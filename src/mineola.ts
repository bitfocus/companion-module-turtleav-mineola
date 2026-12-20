import { isEqual } from 'es-toolkit'
import { ModelNameSchema, type DeviceSchemas } from './schemas.js'
import type { DSPStatus, InputStatus, OutputStatus, PresetStatus, InformationStatus, LevelStatus } from './schemas.js'
import { MODELS, isModel, type Model, type ModelCapabilities } from './models.js'
import { AxiosResponse } from 'axios'
import { ZodError, type ZodType } from 'zod'
import type { WebSocket } from 'ws'
import EventEmitter from 'events'
import { createModuleLogger } from '@companion-module/base'
import { ZodDataError } from './errors.js'

const logger = createModuleLogger('Device')

// Parses with the given schema, wrapping any ZodError with the raw input so callers can log it.
function parseOrThrow<T>(schema: ZodType<T>, data: unknown): T {
	try {
		return schema.parse(data)
	} catch (err) {
		if (err instanceof ZodError) throw new ZodDataError(err, data)
		throw err
	}
}

export interface MineolaEvents {
	inputs: []
	outputs: []
	presets: []
	information: []
	power: []
	outputMaster: []
	levels: []
	/** An input, output or preset name changed, so definitions with channel dropdowns need rebuilding */
	channelNames: []
}

/** The events that carry device state, which feedbacks subscribe to — everything except channelNames */
export type MineolaStateEvent = Exclude<keyof MineolaEvents, 'channelNames'>

/** The responses a Mineola is built from, as fetched at connect */
export type MineolaResponses = {
	info: AxiosResponse<unknown>
	inputs: AxiosResponse<unknown>
	presets: AxiosResponse<unknown>
	/** Only for a model with outputs: the others refuse get_output_status */
	outputs?: AxiosResponse<unknown>
}

type MineolaState = {
	inputs: InputStatus
	outputs: OutputStatus | undefined
	presets: PresetStatus
	info: InformationStatus
}

const NO_LEVELS: readonly number[] = []

/** A device of any supported model. Despite the name, that includes the JEF */
export class Mineola extends EventEmitter<MineolaEvents> {
	public readonly model: Model
	public readonly capabilities: ModelCapabilities
	#schemas: DeviceSchemas
	#inputs: InputStatus
	/** Undefined for a model without outputs */
	#outputs: OutputStatus | undefined
	#presets: PresetStatus
	#information: InformationStatus
	#levels: LevelStatus = {
		input_level: [] as number[],
		output_level: [] as number[],
		comhead: 'get_level',
	}
	#power: boolean = false
	#outputMaster = {
		volume: 0,
		mute: false,
	}
	#isVerbose: () => boolean
	#onError: (err: unknown) => void

	private constructor(model: Model, state: MineolaState, isVerbose: () => boolean, onError: (err: unknown) => void) {
		super()
		this.model = model
		this.capabilities = MODELS[model].capabilities
		this.#schemas = MODELS[model].schemas
		this.#isVerbose = isVerbose
		this.#onError = onError
		this.#inputs = state.inputs
		this.#outputs = state.outputs
		this.#presets = state.presets
		this.#information = state.info
		this.power = state.info.power
		this.#updateOutputMaster(state.info)
	}

	/**
	 * The model that sent a get_information_status reply, which decides what else to fetch and how to parse it
	 * @throws for a model the module doesn't support
	 */
	public static identify(info: AxiosResponse<unknown>): Model {
		const { model_name } = parseOrThrow(ModelNameSchema, info.data)
		if (!isModel(model_name)) throw new Error(`Unrecognised device model ${model_name}, can not initialise`)
		return model_name
	}

	/** @throws for an unsupported model, a reply that doesn't fit the model's schemas, or missing outputs */
	public static createMineola(
		responses: MineolaResponses,
		isVerbose: () => boolean,
		onError: (err: unknown) => void,
	): Mineola {
		const model = Mineola.identify(responses.info)
		const { schemas } = MODELS[model]
		let outputs: OutputStatus | undefined
		if (schemas.output) {
			if (!responses.outputs) throw new Error(`${model} has outputs, but no output status was fetched`)
			outputs = parseOrThrow(schemas.output, responses.outputs.data)
		}
		const state: MineolaState = {
			info: parseOrThrow(schemas.information, responses.info.data),
			inputs: parseOrThrow(schemas.input, responses.inputs.data),
			presets: parseOrThrow(schemas.preset, responses.presets.data),
			outputs,
		}
		return new Mineola(model, state, isVerbose, onError)
	}

	/** Verbose-only detail, gated on the connection's Verbose Logs setting */
	#debug(msg: object): void {
		if (!this.#isVerbose()) return
		logger.debug(JSON.stringify(msg))
	}

	public set WebSocketMessage(msg: WebSocket.MessageEvent) {
		const data = typeof msg.data == 'string' ? JSON.parse(msg.data) : msg.data
		this.#debug({ type: typeof data, data })
		if (typeof data !== 'object' || Object.keys(data).length == 0) return
		const result = this.#schemas.webSocket.safeParse(data)
		if (result.success) {
			const status = result.data

			switch (status.comhead) {
				case 'get_input_status':
					this.#updateInputs(status)
					break

				case 'get_output_status':
					this.#updateOutputs(status)
					break

				case 'get_preset_status':
					this.#updatePresets(status)
					break

				case 'get_information_status':
					this.#updateInformation(status)
					break

				case 'get_dsp_status':
					this.power = status.power
					this.#updateOutputMaster(status)
					break

				case 'get_level':
					this.#debug({ event: 'updating levels', status })
					this.#updatelevels(status)
					break

				// Not used yet. Parsed so that a change to the device's messages is reported rather than missed
				case 'get_peq_status':
				case 'get_input_peq':
				case 'get_comp':
				case 'get_exp':
				case 'get_system_status':
				case 'get_network':
					break
			}
		} else {
			this.#onError(result.error)
		}
	}

	// Private methods that accept already-parsed data
	#updateInputs(ins: InputStatus): void {
		this.power = ins.power
		if (isEqual(this.#inputs, ins)) return
		const namesChanged = !isEqual(this.#inputs.input_name, ins.input_name)
		this.#inputs = ins
		this.emit('inputs')
		if (namesChanged) this.emit('channelNames')
	}

	#updateOutputs(outs: OutputStatus): void {
		this.power = outs.power
		this.#updateOutputMaster(outs)
		if (isEqual(this.#outputs, outs)) return
		const namesChanged = !isEqual(this.#outputs?.output_name, outs.output_name)
		this.#outputs = outs
		this.emit('outputs')
		if (namesChanged) this.emit('channelNames')
	}

	#updatePresets(presets: PresetStatus): void {
		this.power = presets.power
		// The one message that names the output master's fields differently
		if ('o_master_vol_mute' in presets) {
			this.outputMasterMute = presets.o_master_vol_mute
			this.outputMasterVolume = presets.o_master_vol_value
		}
		if (isEqual(this.#presets, presets)) return
		const namesChanged = !isEqual(this.#presets.name, presets.name)
		this.#presets = presets
		this.emit('presets')
		if (namesChanged) this.emit('channelNames')
	}

	#updateInformation(info: InformationStatus): void {
		this.power = info.power
		this.#updateOutputMaster(info)
		if (isEqual(this.#information, info)) return
		this.#information = info
		this.emit('information')
	}

	/** The models with an output master report it in most status messages. The JEF has none, and reports neither */
	#updateOutputMaster(status: InformationStatus | DSPStatus | OutputStatus): void {
		if (!('output_master_vol_mute' in status)) return
		this.outputMasterMute = status.output_master_vol_mute
		this.outputMasterVolume = status.output_master_vol_value
	}

	/** @throws for a model without outputs. Only the output actions call this, and only models with outputs get them */
	#requireOutputs(): OutputStatus {
		if (!this.#outputs) throw new Error(`${this.model} has no outputs`)
		return this.#outputs
	}

	#updatelevels(levels: LevelStatus) {
		this.#debug({ event: 'Update Mineola levels', levels })
		this.#levels = levels
		this.emit('levels')
	}

	// Public setters for HTTP responses
	public set inputs(inputs: AxiosResponse<unknown>) {
		const ins = parseOrThrow(this.#schemas.input, inputs.data)
		this.#updateInputs(ins)
	}

	public set outputs(outputs: AxiosResponse<unknown>) {
		if (!this.#schemas.output) throw new Error(`${this.model} has no outputs`)
		const outs = parseOrThrow(this.#schemas.output, outputs.data)
		this.#updateOutputs(outs)
	}

	public set presets(preset: AxiosResponse<unknown>) {
		const presets = parseOrThrow(this.#schemas.preset, preset.data)
		this.#updatePresets(presets)
	}

	public set info(info: AxiosResponse<unknown>) {
		const information = parseOrThrow(this.#schemas.information, info.data)
		this.#updateInformation(information)
	}

	public set dsp(status: AxiosResponse<unknown>) {
		const dsp = parseOrThrow(this.#schemas.dsp, status.data)
		this.#updateOutputMaster(dsp)
		this.power = dsp.power
	}

	// Public getters

	public get inputs(): Readonly<InputStatus> {
		return this.#inputs
	}

	/** @throws for a model without outputs: check `capabilities.outputs` first */
	public get outputs(): Readonly<OutputStatus> {
		return this.#requireOutputs()
	}

	public get presets(): Readonly<PresetStatus> {
		return this.#presets
	}

	public get info(): Readonly<InformationStatus> {
		return this.#information
	}

	get inputCount(): number {
		return this.#inputs.input_name.length
	}

	get outputCount(): number {
		return this.#outputs?.output_name.length ?? 0
	}

	get presetCount(): number {
		return this.#presets.name.length
	}

	get power(): boolean {
		return this.#power
	}

	get outputMasterMute(): boolean {
		return this.#outputMaster.mute
	}

	get outputMasterVolume(): number {
		return this.#outputMaster.volume
	}

	public get levelsInput(): Readonly<number[]> {
		return this.#levels.input_level
	}

	/** Empty for a model without outputs */
	public get levelsOutput(): Readonly<number[]> {
		return 'output_level' in this.#levels ? this.#levels.output_level : NO_LEVELS
	}

	// Public setters

	set power(state: boolean) {
		if (this.#power == state) return
		this.#power = state
		this.emit('power')
	}

	set outputMasterMute(state: boolean) {
		if (this.#outputMaster.mute == state) return
		this.#outputMaster.mute = state
		this.emit('outputMaster')
	}

	set outputMasterVolume(value: number) {
		if (this.#outputMaster.volume == value) return
		this.#outputMaster.volume = value
		this.emit('outputMaster')
	}

	set outputMasterMember(value: { source: number; onoff: boolean }) {
		const outputs = this.#requireOutputs()
		if (outputs.master_out_member[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.master_out_member[value.source] === value.onoff) return
		outputs.master_out_member[value.source] = value.onoff
		this.emit('outputs')
	}

	set outputGain(value: { source: number; gain: number }) {
		const outputs = this.#requireOutputs()
		if (outputs.output_gain[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.output_gain[value.source] == value.gain) return
		outputs.output_gain[value.source] = value.gain
		this.emit('outputs')
	}

	set outputLevel(value: { source: number; level: number }) {
		const outputs = this.#requireOutputs()
		if (outputs.select_level[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.select_level[value.source] == value.level) return
		outputs.select_level[value.source] = value.level
		this.emit('outputs')
	}

	set outputDelay(value: { source: number; delay: number }) {
		const outputs = this.#requireOutputs()
		if (outputs.output_audio_delay[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.output_audio_delay[value.source] == value.delay) return
		outputs.output_audio_delay[value.source] = value.delay
		this.emit('outputs')
	}

	set outputMute(value: { source: number; mute: boolean }) {
		const outputs = this.#requireOutputs()
		if (outputs.output_volume_mute[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.output_volume_mute[value.source] == value.mute) return
		outputs.output_volume_mute[value.source] = value.mute
		this.emit('outputs')
	}

	set outputName(value: { source: number; name: string }) {
		const outputs = this.#requireOutputs()
		if (outputs.output_name[value.source] == undefined) throw new Error('Output out of range')
		if (outputs.output_name[value.source] == value.name) return
		outputs.output_name[value.source] = value.name
		this.emit('outputs')
		this.emit('channelNames')
	}

	set presetName(value: { index: number; name: string }) {
		if (this.#presets.name[value.index] == undefined) throw new Error('Preset out of range')
		if (this.#presets.name[value.index] == value.name) return
		this.#presets.name[value.index] = value.name
		this.emit('presets')
		this.emit('channelNames')
	}
	set presetClear(index: number) {
		if (this.#presets.valid[index] == undefined) throw new Error('Preset out of range')
		if (this.#presets.valid[index] == false) return
		this.#presets.valid[index] = false
		this.emit('presets')
	}

	set presetSave(index: number) {
		if (this.#presets.valid[index] == undefined) throw new Error('Preset out of range')
		if (this.#presets.valid[index] == true) return
		this.#presets.valid[index] = true
		this.emit('presets')
	}

	set inputName(value: { source: number; name: string }) {
		if (this.#inputs.input_name[value.source] == undefined) throw new Error('Input out of range')
		if (this.#inputs.input_name[value.source] == value.name) return
		this.#inputs.input_name[value.source] = value.name
		this.emit('inputs')
		this.emit('channelNames')
	}

	set inputGain(value: { source: number; gain: number }) {
		if (this.#inputs.input_gain[value.source] == undefined) throw new Error('Input out of range')
		if (this.#inputs.input_gain[value.source] == value.gain) return
		this.#inputs.input_gain[value.source] = value.gain
		this.emit('inputs')
	}

	set inputSensitivity(value: { source: number; sensitivity: number }) {
		if (this.#inputs.input_sensitivity[value.source] == undefined) throw new Error('Input out of range')
		if (this.#inputs.input_sensitivity[value.source] == value.sensitivity) return
		this.#inputs.input_sensitivity[value.source] = value.sensitivity
		this.emit('inputs')
	}

	set inputMute(value: { source: number; mute: boolean }) {
		if (this.#inputs.input_mute[value.source] == undefined) throw new Error('Input out of range')
		if (this.#inputs.input_mute[value.source] == value.mute) return
		this.#inputs.input_mute[value.source] = value.mute
		this.emit('inputs')
	}

	set inputPhantom(value: { source: number; p48: boolean }) {
		if (this.#inputs.input_phantom_power[value.source] == undefined) throw new Error('Input out of range')
		if (this.#inputs.input_phantom_power[value.source] == value.p48) return
		this.#inputs.input_phantom_power[value.source] = value.p48
		this.emit('inputs')
	}
}

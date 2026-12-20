import * as z from 'zod'
import { SetMessage, EqTypes, InputSensitivity, JefInputSensitivity } from './types.js'

// Schemas that are parsed directly are exported wrapped in z.compile(), so zod generates a specialised
// parser once at load rather than walking the schema on every parse. Compile here, at module scope —
// never at a parse site, which would regenerate the parser on every call.
//
// Composite schemas (the per-model websocket unions below) are built from the uncompiled bases and compiled once as a
// whole, rather than composed from the compiled exports.
//
// Two families share the protocol. The Mineolas (and the Phoenix 8x8) have outputs and an output master, and report
// the master's volume and mute in most status messages. The JEF has one mic input, no outputs and no output master,
// and adds a compressor, an expander and an input PEQ. So most messages have a base schema, which the JEF uses, and
// a Mineola schema extending it with the output master fields.

const BinaryBooleanSchema = z.union([z.literal(0), z.literal(1)]).transform((n) => n === 1)

const binaryBooleanArray = (size: number) => z.array(BinaryBooleanSchema).length(size)
const stringArray = (size: number) => z.array(z.string()).length(size)
/** Ids into one of the `as const` label lists in types.ts */
const choiceIdArray = (choices: readonly string[], size: number) =>
	z
		.array(
			z
				.int()
				.min(0)
				.max(choices.length - 1),
		)
		.length(size)

/** The output master's state, which the Mineolas report in most status messages */
const outputMasterFields = {
	output_master_vol_value: z.int().min(0).max(100),
	output_master_vol_mute: BinaryBooleanSchema,
}

/** A meter reading in dB. Silence reads -84 on both families */
const MeterLevelSchema = z.number().min(-200).max(0)

/**********************/
/*  Message Response  */
/**********************/

export const SetResponseSchema = z.object({
	comhead: z.enum(SetMessage),
	result: z.int(),
})

export type SetResponseSchema = z.infer<typeof SetResponseSchema>

export const MessageErrorSchema = z.object({
	comhead: z.string(),
	error: z.string(),
	result: z.string(),
})

export type MessageErrorSchema = z.infer<typeof MessageErrorSchema>

export const SetOrErrorResponseSchema = z.compile(z.union([SetResponseSchema, MessageErrorSchema]))

export type SetOrErrorResponse = z.infer<typeof SetOrErrorResponseSchema>

/**********************/
/*    Input Status    */
/**********************/

type MineolaSize = 2 | 4 | 8 | 16

const createInputStatusSchema = (size: number, gain: { min: number; max: number }, sensitivities: readonly string[]) =>
	z.object({
		power: BinaryBooleanSchema,
		input_gain: z.array(z.number().min(gain.min).max(gain.max)).length(size),
		input_mute: binaryBooleanArray(size),
		input_sensitivity: choiceIdArray(sensitivities, size),
		input_phantom_power: binaryBooleanArray(size),
		input_name: stringArray(size),
		comhead: z.literal('get_input_status'),
	})

export const MINEOLA_INPUT_GAIN = { min: -12, max: 12 } as const
/** From the JEF's web UI, whose gain slider runs -60 to 12 in 0.1 steps */
export const JEF_INPUT_GAIN = { min: -60, max: 12 } as const

const mineolaInputStatus = (size: MineolaSize) => createInputStatusSchema(size, MINEOLA_INPUT_GAIN, InputSensitivity)

// Uncompiled bases for each model, used to build the websocket unions
const inputStatus2 = mineolaInputStatus(2)
const inputStatus4 = mineolaInputStatus(4)
const inputStatus8 = mineolaInputStatus(8)
const inputStatus16 = mineolaInputStatus(16)
/** The JEF's adds whether the input PEQ and the expander are switched on */
const jefInputStatus = createInputStatusSchema(1, JEF_INPUT_GAIN, JefInputSensitivity).extend({
	input_peq: binaryBooleanArray(1),
	input_expand: binaryBooleanArray(1),
})

export type MineolaInputStatus = z.infer<typeof inputStatus2>
export type JefInputStatus = z.infer<typeof jefInputStatus>
export type InputStatus = MineolaInputStatus | JefInputStatus

/**********************/
/*   Output Status    */
/*   Mineolas only    */
/**********************/

const createOutputStatusSchema = (size: MineolaSize) => {
	const GainArray = z.array(z.number().min(-60).max(15)).length(size)
	const DelayArray = z.array(z.int().min(0).max(50)).length(size)
	const OutputLevelArray = z.array(z.int().min(0).max(5)).length(size)
	return z.object({
		power: BinaryBooleanSchema,
		...outputMasterFields,
		master_out_member: binaryBooleanArray(size),
		output_gain: GainArray,
		output_volume_mute: binaryBooleanArray(size),
		output_audio_delay: DelayArray,
		output_name: stringArray(size),
		select_level: OutputLevelArray,
		comhead: z.literal('get_output_status'),
	})
}

// Uncompiled bases for each size, used to build the websocket unions
const outputStatus2 = createOutputStatusSchema(2)
const outputStatus4 = createOutputStatusSchema(4)
const outputStatus8 = createOutputStatusSchema(8)
const outputStatus16 = createOutputStatusSchema(16)

export type OutputStatus = z.infer<typeof outputStatus2>

/**********************/
/*   Preset Status    */
/**********************/

const createPresetStatusSchema = (size: number) =>
	z.object({
		power: BinaryBooleanSchema,
		valid: binaryBooleanArray(size),
		name: stringArray(size),
		comhead: z.literal('get_preset_status'),
	})

/** The Mineolas have 5 presets, and name the output master's fields differently in this one message */
const mineolaPresetStatus = createPresetStatusSchema(5).extend({
	o_master_vol_value: z.int().min(0).max(100),
	o_master_vol_mute: BinaryBooleanSchema,
})
const jefPresetStatus = createPresetStatusSchema(8)

export type PresetStatus = z.infer<typeof mineolaPresetStatus> | z.infer<typeof jefPresetStatus>

/**********************/
/* Information Status */
/**********************/

const informationStatus = z.object({
	power: BinaryBooleanSchema,
	model_name: z.string(),
	version: z.string(),
	mcu_version: z.string(),
	depsdk: z.string(),
	ip_hostname: z.string(),
	mac_address: z.string(),
	secondary_mac_address: z.string(),
	ip_address: z.string(),
	subnet_mask: z.string(),
	gateway: z.string(),
	static_ip_address: z.string(),
	static_subnet_mask: z.string(),
	static_gateway: z.string(),
	secondary_ip_address: z.string(),
	secondary_subnet_mask: z.string(),
	secondary_gateway: z.string(),
	secondary_static_ip_address: z.string(),
	secondary_static_subnet_mask: z.string(),
	secondary_static_gateway: z.string(),
	def_hostname: z.string(),
	comhead: z.literal('get_information_status'),
	result: z.int(),
})
const mineolaInformationStatus = informationStatus.extend(outputMasterFields)

export type InformationStatus = z.infer<typeof informationStatus> | z.infer<typeof mineolaInformationStatus>

/**
 * Just enough of get_information_status to tell which model answered, before its own schemas can be chosen. Any
 * model's reply passes; whether the model is one the module knows is the caller's question.
 */
export const ModelNameSchema = z.compile(
	z.object({ model_name: z.string(), comhead: z.literal('get_information_status') }),
)

/**********************/
/*   ParaEQ Status    */
/*   Mineolas only    */
/**********************/

const PEQBandSchema = z.object({
	id: z.int().min(0).max(7),
	frequency: z.int().min(20).max(20000),
	gain: z.number().min(-15).max(15),
	type: z.enum(EqTypes),
	quality: z.number().min(0.02).max(16),
	bypass: BinaryBooleanSchema,
})

export const PEQStatusSchema = z.object({
	power: BinaryBooleanSchema,
	chn: z.int(),
	preset: z.int(),
	stereo: BinaryBooleanSchema,
	flat: z.array(PEQBandSchema).length(8),
	custom1: z.array(PEQBandSchema).length(8),
	custom2: z.array(PEQBandSchema).length(8),
	comhead: z.literal('get_peq_status'),
})

export type PEQStatus = z.infer<typeof PEQStatusSchema>
export type PEQBand = z.infer<typeof PEQBandSchema>

/**********************/
/*  Input PEQ Status  */
/*      JEF only      */
/**********************/

/** Sent on request with `chn`, and pushed on the websocket at connect and when it changes */
export const InputPEQStatusSchema = z.object({
	power: BinaryBooleanSchema,
	chn: z.int(),
	/** Whether the PEQ is switched on, as `input_peq` in get_input_status */
	input_status: BinaryBooleanSchema,
	custom: z.array(PEQBandSchema).length(8),
	comhead: z.literal('get_input_peq'),
})

export type InputPEQStatus = z.infer<typeof InputPEQStatusSchema>

/**********************/
/*     Dynamics       */
/*      JEF only      */
/**********************/

// Ranges from the JEF's web UI (firmware V1.10.04). Sent on request with `chn`, and pushed on the websocket when they
// change, but not at connect.

const RatioSchema = z.number().min(1).max(20)
const DynamicsThresholdSchema = z.number().min(-60).max(0)

export const CompressorStatusSchema = z.object({
	comhead: z.literal('get_comp'),
	chn: z.int(),
	status: BinaryBooleanSchema,
	threshold: DynamicsThresholdSchema,
	ratio: RatioSchema,
	/** ms */
	attack: z.int().min(1).max(500),
	/** ms */
	release: z.number().min(1).max(2000),
	result: z.int(),
})

export type CompressorStatus = z.infer<typeof CompressorStatusSchema>

export const ExpanderStatusSchema = z.object({
	comhead: z.literal('get_exp'),
	chn: z.int(),
	/** Gain reduction, dB */
	gr: MeterLevelSchema,
	status: BinaryBooleanSchema,
	threshold: DynamicsThresholdSchema,
	/** ms */
	hold_time: z.int().min(0).max(2000),
	/** dB/s */
	decay: z.number().min(1).max(120),
	ratio: RatioSchema,
	result: z.int(),
})

export type ExpanderStatus = z.infer<typeof ExpanderStatusSchema>

/**********************/
/*     Dsp Status     */
/**********************/

const dspStatus = z.object({
	power: BinaryBooleanSchema,
	comhead: z.literal('get_dsp_status'),
})
const mineolaDspStatus = dspStatus.extend(outputMasterFields)

export type DSPStatus = z.infer<typeof dspStatus> | z.infer<typeof mineolaDspStatus>

/**********************/
/*   System Status    */
/**********************/

const systemStatus = z.object({
	power: BinaryBooleanSchema,
	macaddress: z.string(),
	standby_mode: z.int(),
	auto_standby_time: z.int(),
	comhead: z.literal('get_system_status'),
})
const mineolaSystemStatus = systemStatus.extend(outputMasterFields)

export type SystemStatus = z.infer<typeof systemStatus> | z.infer<typeof mineolaSystemStatus>

/**********************/
/*   Network Status   */
/**********************/

const networkStatus = z.object({
	power: BinaryBooleanSchema,
	ip_mode: z.number(),
	tcpip_port: z.number(),
	telnet_port: z.number(),
	ip_address: z.string(),
	subnet_mask: z.string(),
	dnsserver: z.string(),
	gateway: z.string(),
	static_ip_address: z.string(),
	static_subnet_mask: z.string(),
	static_gateway: z.string(),
	secondary_ip_mode: z.number(),
	secondary_ip_address: z.string(),
	secondary_subnet_mask: z.string(),
	secondary_gateway: z.string(),
	secondary_static_ip_address: z.string(),
	secondary_static_subnet_mask: z.string(),
	secondary_static_gateway: z.string(),
	macaddress: z.string(),
	domain_name: z.string(),
	comhead: z.literal('get_network'),
	result: z.literal(1),
})
const mineolaNetworkStatus = networkStatus.extend(outputMasterFields)

export type NetworkStatus = z.infer<typeof networkStatus> | z.infer<typeof mineolaNetworkStatus>

/**********************/
/*       Levels       */
/* Only on websocket  */
/**********************/

const mineolaLevelStatus = z.object({
	input_level: z.array(MeterLevelSchema),
	output_level: z.array(MeterLevelSchema),
	comhead: z.literal('get_level'),
})

/** The JEF has no outputs to meter, and meters its dynamics instead */
const jefLevelStatus = z.object({
	input_level: z.array(MeterLevelSchema),
	/** Expander gain reduction */
	exp_gr: z.array(MeterLevelSchema),
	/** Compressor gain reduction */
	com_gr: z.array(MeterLevelSchema),
	/** Compressor output level */
	com_output: z.array(MeterLevelSchema),
	comhead: z.literal('get_level'),
})

export type LevelStatus = z.infer<typeof mineolaLevelStatus> | z.infer<typeof jefLevelStatus>

/**********************/
/*     Websocket      */
/**********************/

const mineolaWebSocketMessage = (
	inputStatus: ReturnType<typeof mineolaInputStatus>,
	outputStatus: ReturnType<typeof createOutputStatusSchema>,
) =>
	z.discriminatedUnion('comhead', [
		mineolaLevelStatus,
		mineolaPresetStatus,
		mineolaInformationStatus,
		PEQStatusSchema,
		mineolaDspStatus,
		mineolaSystemStatus,
		mineolaNetworkStatus,
		inputStatus,
		outputStatus,
	])

const jefWebSocketMessage = z.discriminatedUnion('comhead', [
	jefLevelStatus,
	jefPresetStatus,
	informationStatus,
	InputPEQStatusSchema,
	CompressorStatusSchema,
	ExpanderStatusSchema,
	dspStatus,
	systemStatus,
	networkStatus,
	jefInputStatus,
])

export type WebSocketMessage = z.infer<ReturnType<typeof mineolaWebSocketMessage>> | z.infer<typeof jefWebSocketMessage>

/**********************/
/*  Schemas by model  */
/**********************/

/** The schemas for one model's messages, chosen once the model is known */
export type DeviceSchemas = {
	input: z.ZodType<InputStatus>
	/** Undefined for a model without outputs, which refuses get_output_status */
	output: z.ZodType<OutputStatus> | undefined
	preset: z.ZodType<PresetStatus>
	information: z.ZodType<InformationStatus>
	dsp: z.ZodType<DSPStatus>
	webSocket: z.ZodType<WebSocketMessage>
}

// Shared by every Mineola size, so compiled once here rather than once per size
const mineolaPresetStatusCompiled = z.compile(mineolaPresetStatus)
const mineolaInformationStatusCompiled = z.compile(mineolaInformationStatus)
const mineolaDspStatusCompiled = z.compile(mineolaDspStatus)

const mineolaSchemas = (
	inputStatus: ReturnType<typeof mineolaInputStatus>,
	outputStatus: ReturnType<typeof createOutputStatusSchema>,
): DeviceSchemas => ({
	input: z.compile(inputStatus),
	output: z.compile(outputStatus),
	preset: mineolaPresetStatusCompiled,
	information: mineolaInformationStatusCompiled,
	dsp: mineolaDspStatusCompiled,
	webSocket: z.compile(mineolaWebSocketMessage(inputStatus, outputStatus)),
})

export const MineolaSchemas2 = mineolaSchemas(inputStatus2, outputStatus2)
export const MineolaSchemas4 = mineolaSchemas(inputStatus4, outputStatus4)
export const MineolaSchemas8 = mineolaSchemas(inputStatus8, outputStatus8)
export const MineolaSchemas16 = mineolaSchemas(inputStatus16, outputStatus16)

export const JefSchemas: DeviceSchemas = {
	input: z.compile(jefInputStatus),
	output: undefined,
	preset: z.compile(jefPresetStatus),
	information: z.compile(informationStatus),
	dsp: z.compile(dspStatus),
	webSocket: z.compile(jefWebSocketMessage),
}

import {
	JEF_INPUT_GAIN,
	JefSchemas,
	MINEOLA_INPUT_GAIN,
	MineolaSchemas2,
	MineolaSchemas4,
	MineolaSchemas8,
	MineolaSchemas16,
	type DeviceSchemas,
} from './schemas.js'
import { InputSensitivity, JefInputSensitivity } from './types.js'

/** The models the module supports, by the `model_name` each reports in get_information_status */
export const Model = [
	'TAV-MINEOLA22XLR',
	'TAV-MINEOLA44XLR',
	'TAV-MINEOLA88XLR',
	'TAV-MINEOLA1616XLR',
	'TAV-PHOENIX88',
	'TAV-JEF',
] as const
export type Model = (typeof Model)[number]

export function isModel(name: string): name is Model {
	return (Model as readonly string[]).includes(name)
}

/** What a model has, which decides the actions, feedbacks and presets it is offered and the requests sent to it */
export type ModelCapabilities = {
	outputs: 0 | 2 | 4 | 8 | 16
	/** Has an output master, with set_master_volume and set_master_mute */
	outputMaster: boolean
	/** Accepts set_power. The JEF reports power, but refuses the command as unsupported */
	powerControl: boolean
	/** dB */
	inputGain: { readonly min: number; readonly max: number }
	inputSensitivity: typeof InputSensitivity | typeof JefInputSensitivity
}

export type ModelDefinition = {
	capabilities: ModelCapabilities
	schemas: DeviceSchemas
}

const mineola = (outputs: 2 | 4 | 8 | 16, schemas: DeviceSchemas): ModelDefinition => ({
	capabilities: {
		outputs,
		outputMaster: true,
		powerControl: true,
		inputGain: MINEOLA_INPUT_GAIN,
		inputSensitivity: InputSensitivity,
	},
	schemas,
})

/**
 * The JEF, checked against a unit on firmware V1.10.04 on 2026-12-20: get_output_status, get_peq_status, set_power and
 * set_master_mute all answer `"error": "unsupported command"`. Its input, preset and reboot commands are the Mineolas'.
 */
const jef: ModelDefinition = {
	capabilities: {
		outputs: 0,
		outputMaster: false,
		powerControl: false,
		inputGain: JEF_INPUT_GAIN,
		inputSensitivity: JefInputSensitivity,
	},
	schemas: JefSchemas,
}

export const MODELS: Record<Model, ModelDefinition> = {
	'TAV-MINEOLA22XLR': mineola(2, MineolaSchemas2),
	'TAV-MINEOLA44XLR': mineola(4, MineolaSchemas4),
	'TAV-MINEOLA88XLR': mineola(8, MineolaSchemas8),
	'TAV-PHOENIX88': mineola(8, MineolaSchemas8),
	'TAV-MINEOLA1616XLR': mineola(16, MineolaSchemas16),
	'TAV-JEF': jef,
}

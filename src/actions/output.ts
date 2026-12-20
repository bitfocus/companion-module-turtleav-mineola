import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { ChannelOption } from '../options.js'
import { OutputLevel } from '../types.js'
import { getDropdownChoices } from '../utils.js'
import {
	createNameAction,
	ensureAllActionKeys,
	getChannelIndex,
	getRelativeValue,
	getToggleState,
	MUTE_CHOICES,
	sendCommand,
	STATE_CHOICES,
	type ChannelOptions,
	type NameOptions,
	type ToggleOptions,
} from './consts.js'

/**
 * The outputs, which only the Mineolas have. The values are the ids saved against every button using the action, so
 * they must never change.
 */
export enum ActionIdOutput {
	OutputMasterMember = 'outputMasterMember',
	OutputMute = 'outputMute',
	OutputGain = 'outputGain',
	OutputDelay = 'outputDelay',
	OutputLevel = 'outputLevel',
	OutputName = 'outputName',
}

export type ActionSchemaOutput = {
	[ActionIdOutput.OutputMasterMember]: { options: ChannelOptions & ToggleOptions }
	[ActionIdOutput.OutputMute]: { options: ChannelOptions & ToggleOptions }
	[ActionIdOutput.OutputGain]: { options: ChannelOptions & { gain: number; relative: boolean } }
	[ActionIdOutput.OutputDelay]: { options: ChannelOptions & { delay: number; relative: boolean } }
	[ActionIdOutput.OutputLevel]: { options: ChannelOptions & { level: number } }
	[ActionIdOutput.OutputName]: { options: NameOptions }
}

const OUTPUT_LEVEL_CHOICES = getDropdownChoices(OutputLevel)

export function getOutputActions(self: ModuleInstance): CompanionActionDefinitions<ActionSchemaOutput> {
	if (self.mineola.capabilities.outputs === 0) {
		const none: Partial<CompanionActionDefinitions<ActionSchemaOutput>> = {}
		ensureAllActionKeys(none, ActionIdOutput)
		return none
	}

	return {
		[ActionIdOutput.OutputMasterMember]: {
			name: 'Output - Master Output Member',
			options: [
				ChannelOption(self.mineola.outputs.output_name, 'Output'),
				{
					type: 'dropdown',
					id: 'state',
					label: 'State',
					choices: STATE_CHOICES,
					default: STATE_CHOICES[2].id,
					allowCustom: false,
				},
			],
			callback: async (action, context) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				const state = getToggleState(action.options.state, self.mineola.outputs.master_out_member[out])
				await sendCommand(self, { comhead: 'set_master_out_member', source: out, onoff: state }, context.signal, () => {
					self.mineola.outputMasterMember = { source: out, onoff: Boolean(state) }
				})
			},
		},

		[ActionIdOutput.OutputMute]: {
			name: 'Output - Mute',
			options: [
				ChannelOption(self.mineola.outputs.output_name, 'Output'),
				{
					type: 'dropdown',
					id: 'state',
					label: 'State',
					choices: MUTE_CHOICES,
					default: MUTE_CHOICES[2].id,
					allowCustom: false,
				},
			],
			callback: async (action, context) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				const state = getToggleState(action.options.state, self.mineola.outputs.output_volume_mute[out])
				await sendCommand(self, { comhead: 'set_output_mute', source: out, mute: state }, context.signal, () => {
					self.mineola.outputMute = { source: out, mute: Boolean(state) }
				})
			},
		},

		[ActionIdOutput.OutputGain]: {
			name: 'Output - Gain',
			options: [
				ChannelOption(self.mineola.outputs.output_name, 'Output'),
				{
					type: 'number',
					id: 'gain',
					label: 'Gain',
					default: 0,
					min: -72,
					max: 72,
					description: `Range: -60 to 12. When relative is enabled negative values decrease gain`,
				},
				{
					type: 'checkbox',
					id: 'relative',
					label: 'Relative',
					default: false,
					description: 'Enable to make a relative gain adjustment',
				},
			],
			callback: async (action, context) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				const { gain, relative } = action.options
				const value = getRelativeValue(gain, relative, self.mineola.outputs.output_gain[out], -60, 12, true)
				await sendCommand(self, { comhead: 'set_output_gain', source: out, gain: value }, context.signal, () => {
					self.mineola.outputGain = { source: out, gain: value }
				})
			},
			learn: (action) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				return {
					gain: self.mineola.outputs.output_gain[out],
					relative: false,
				}
			},
		},

		[ActionIdOutput.OutputDelay]: {
			name: 'Output - Delay',
			options: [
				ChannelOption(self.mineola.outputs.output_name, 'Output'),
				{
					type: 'number',
					id: 'delay',
					label: 'Delay (mS)',
					default: 0,
					min: -50,
					max: 50,
					asInteger: true,
					description: `Range: 0 to 50. When relative is enabled negative values decrease delay`,
				},
				{
					type: 'checkbox',
					id: 'relative',
					label: 'Relative',
					default: false,
					description: 'Enable to make a relative delay adjustment',
				},
			],
			callback: async (action, context) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				const { delay, relative } = action.options
				const value = getRelativeValue(delay, relative, self.mineola.outputs.output_audio_delay[out], 0, 50)
				await sendCommand(self, { comhead: 'set_output_delay', source: out, delay: value }, context.signal, () => {
					self.mineola.outputDelay = { source: out, delay: value }
				})
			},
			learn: (action) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				return {
					delay: self.mineola.outputs.output_audio_delay[out],
					relative: false,
				}
			},
		},

		[ActionIdOutput.OutputLevel]: {
			name: 'Output - Level',
			options: [
				ChannelOption(self.mineola.outputs.output_name, 'Output'),
				{
					type: 'dropdown',
					id: 'level',
					label: 'Level',
					default: OUTPUT_LEVEL_CHOICES[0].id,
					choices: OUTPUT_LEVEL_CHOICES,
				},
			],
			callback: async (action, context) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				const value = Number(action.options.level)
				await sendCommand(self, { comhead: 'set_output_level', source: out, level: value }, context.signal, () => {
					self.mineola.outputLevel = { source: out, level: value }
				})
			},
			learn: (action) => {
				const out = getChannelIndex(action.options, self.mineola.outputCount)
				return {
					level: self.mineola.outputs.select_level[out],
				}
			},
		},

		[ActionIdOutput.OutputName]: createNameAction(
			self,
			'output',
			'set_output_name',
			self.mineola.outputCount,
			() => self.mineola.outputs.output_name,
		),
	}
}

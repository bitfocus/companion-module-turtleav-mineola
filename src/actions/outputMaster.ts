import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import {
	ensureAllActionKeys,
	getRelativeValue,
	getToggleState,
	MUTE_CHOICES,
	sendCommand,
	type ToggleOptions,
} from './consts.js'

/**
 * The output master, which only the Mineolas have. The values are the ids saved against every button using the
 * action, so they must never change.
 */
export enum ActionIdOutputMaster {
	OutputMasterMute = 'outputMasterMute',
	OutputMasterVolume = 'outputMasterVolume',
}

export type ActionSchemaOutputMaster = {
	[ActionIdOutputMaster.OutputMasterMute]: { options: ToggleOptions }
	[ActionIdOutputMaster.OutputMasterVolume]: { options: { volume: number; relative: boolean } }
}

export function getOutputMasterActions(self: ModuleInstance): CompanionActionDefinitions<ActionSchemaOutputMaster> {
	if (!self.mineola.capabilities.outputMaster) {
		const none: Partial<CompanionActionDefinitions<ActionSchemaOutputMaster>> = {}
		ensureAllActionKeys(none, ActionIdOutputMaster)
		return none
	}

	return {
		[ActionIdOutputMaster.OutputMasterMute]: {
			name: 'Output Master - Mute',
			options: [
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
				const state = getToggleState(action.options.state, self.mineola.outputMasterMute)
				await sendCommand(self, { comhead: 'set_master_mute', mute: state }, context.signal, () => {
					self.mineola.outputMasterMute = Boolean(state)
				})
			},
		},

		[ActionIdOutputMaster.OutputMasterVolume]: {
			name: 'Output Master - Volume',
			options: [
				{
					type: 'number',
					id: 'volume',
					label: 'Volume',
					default: 50,
					min: -100,
					max: 100,
					asInteger: true,
					description: `Range: 0 to 100. When relative is enabled negative values decrease volume`,
				},
				{
					type: 'checkbox',
					id: 'relative',
					label: 'Relative',
					default: false,
					description: 'Enable to make a relative volume adjustment',
				},
			],
			callback: async (action, context) => {
				const { volume, relative } = action.options
				const value = getRelativeValue(volume, relative, self.mineola.outputMasterVolume, 0, 100)
				await sendCommand(self, { comhead: 'set_master_volume', volume: value }, context.signal, () => {
					self.mineola.outputMasterVolume = value
				})
			},
			learn: () => ({
				volume: self.mineola.outputMasterVolume,
				relative: false,
			}),
		},
	}
}

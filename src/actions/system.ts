import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import {
	ensureAllActionKeys,
	getToggleState,
	logger,
	sendCommand,
	STATE_CHOICES,
	type ToggleOptions,
} from './consts.js'

/**
 * Power and reboot. The values are the ids saved against every button using the action, so they must never change —
 * they predate the enums and are camelCase for that reason.
 */
export enum ActionIdSystem {
	Power = 'power',
	Reboot = 'reboot',
}

export type ActionSchemaSystem = {
	[ActionIdSystem.Power]: { options: ToggleOptions }
	[ActionIdSystem.Reboot]: { options: Record<string, never> }
}

export function getSystemActions(self: ModuleInstance): CompanionActionDefinitions<ActionSchemaSystem> {
	const actions: Partial<CompanionActionDefinitions<ActionSchemaSystem>> = {}

	if (self.mineola.capabilities.powerControl) {
		actions[ActionIdSystem.Power] = {
			name: 'Power',
			options: [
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
				const state = getToggleState(action.options.state, self.mineola.power)
				await sendCommand(self, { comhead: 'set_power', power: state }, context.signal, () => {
					self.mineola.power = Boolean(state)
				})
			},
		}
	}

	actions[ActionIdSystem.Reboot] = {
		name: 'Reboot',
		options: [],
		callback: async (_action, context) => {
			await sendCommand(self, { comhead: 'set_system_reboot' }, context.signal, () => {
				logger.info(`Device rebooting`)
			})
		},
	}

	ensureAllActionKeys(actions, ActionIdSystem)
	return actions
}

import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { ChannelOption } from '../options.js'
import { getDropdownChoices } from '../utils.js'
import {
	createNameAction,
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
 * The inputs, which every model has, though gain range and sensitivities differ by model. The values are the ids
 * saved against every button using the action, so they must never change.
 */
export enum ActionIdInput {
	InputMute = 'inputMute',
	InputPhantom = 'inputPhantom',
	InputGain = 'inputGain',
	InputSensitivity = 'inputSensitivity',
	InputName = 'inputName',
}

export type ActionSchemaInput = {
	[ActionIdInput.InputMute]: { options: ChannelOptions & ToggleOptions }
	[ActionIdInput.InputPhantom]: { options: ChannelOptions & ToggleOptions }
	[ActionIdInput.InputGain]: { options: ChannelOptions & { gain: number; relative: boolean } }
	[ActionIdInput.InputSensitivity]: { options: ChannelOptions & { sensitivity: number } }
	[ActionIdInput.InputName]: { options: NameOptions }
}

export function getInputActions(self: ModuleInstance): CompanionActionDefinitions<ActionSchemaInput> {
	const { inputGain, inputSensitivity } = self.mineola.capabilities
	const sensitivityChoices = getDropdownChoices(inputSensitivity)
	/** Wide enough for a relative step across the whole range */
	const gainSpan = inputGain.max - inputGain.min

	return {
		[ActionIdInput.InputMute]: {
			name: 'Input - Mute',
			options: [
				ChannelOption(self.mineola.inputs.input_name, 'Input'),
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
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				const state = getToggleState(action.options.state, self.mineola.inputs.input_mute[input])
				await sendCommand(self, { comhead: 'set_input_mute', source: input, mute: state }, context.signal, () => {
					self.mineola.inputMute = { source: input, mute: Boolean(state) }
				})
			},
		},

		[ActionIdInput.InputPhantom]: {
			name: 'Input - Phantom Power',
			options: [
				ChannelOption(self.mineola.inputs.input_name, 'Input'),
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
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				const state = getToggleState(action.options.state, self.mineola.inputs.input_phantom_power[input])
				await sendCommand(
					self,
					{ comhead: 'set_input_phantom_power', source: input, onoff: state },
					context.signal,
					() => {
						self.mineola.inputPhantom = { source: input, p48: Boolean(state) }
					},
				)
			},
		},

		[ActionIdInput.InputGain]: {
			name: 'Input - Gain',
			options: [
				ChannelOption(self.mineola.inputs.input_name, 'Input'),
				{
					type: 'number',
					id: 'gain',
					label: 'Gain',
					default: 0,
					min: -gainSpan,
					max: gainSpan,
					description: `Range: ${inputGain.min} to ${inputGain.max}. When relative is enabled negative values decrease gain`,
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
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				const { gain, relative } = action.options
				const value = getRelativeValue(
					gain,
					relative,
					self.mineola.inputs.input_gain[input],
					inputGain.min,
					inputGain.max,
					true,
				)
				await sendCommand(self, { comhead: 'set_input_gain', source: input, gain: value }, context.signal, () => {
					self.mineola.inputGain = { source: input, gain: value }
				})
			},
			learn: (action) => {
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				return {
					gain: self.mineola.inputs.input_gain[input],
					relative: false,
				}
			},
		},

		[ActionIdInput.InputSensitivity]: {
			name: 'Input - Sensitivity',
			options: [
				ChannelOption(self.mineola.inputs.input_name, 'Input'),
				{
					type: 'dropdown',
					id: 'sensitivity',
					label: 'Sensitivity',
					default: sensitivityChoices[0].id,
					choices: sensitivityChoices,
				},
			],
			callback: async (action, context) => {
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				const value = Number(action.options.sensitivity)
				await sendCommand(
					self,
					{ comhead: 'set_input_sensitivity', source: input, sensitivity: value },
					context.signal,
					() => {
						self.mineola.inputSensitivity = { source: input, sensitivity: value }
					},
				)
			},
			learn: (action) => {
				const input = getChannelIndex(action.options, self.mineola.inputCount)
				return {
					sensitivity: self.mineola.inputs.input_sensitivity[input],
				}
			},
		},

		[ActionIdInput.InputName]: createNameAction(
			self,
			'input',
			'set_input_name',
			self.mineola.inputCount,
			() => self.mineola.inputs.input_name,
		),
	}
}

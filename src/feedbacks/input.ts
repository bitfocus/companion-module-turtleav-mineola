import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import type { InputSensitivity, JefInputSensitivity } from '../types.js'
import {
	channelBoolean,
	channelValue,
	meterLevel,
	type BooleanFeedback,
	type ChannelOptions,
	type ValueFeedback,
} from './consts.js'

/**
 * The inputs, which every model has. The values are the ids saved against every button using the feedback, so they
 * must never change.
 */
export enum FeedbackIdInput {
	InputMute = 'inputMute',
	InputP48 = 'inputP48',
	InputGain = 'inputGain',
	InputSensitivity = 'inputSensitivity',
	InputName = 'inputName',
	InputSignalLevel = 'inputSignalLevel',
}

export type FeedbackSchemaInput = {
	[FeedbackIdInput.InputMute]: BooleanFeedback<ChannelOptions>
	[FeedbackIdInput.InputP48]: BooleanFeedback<ChannelOptions>
	[FeedbackIdInput.InputGain]: ValueFeedback<ChannelOptions, number>
	/** The labels differ by model */
	[FeedbackIdInput.InputSensitivity]: ValueFeedback<ChannelOptions, InputSensitivity | JefInputSensitivity>
	[FeedbackIdInput.InputName]: ValueFeedback<ChannelOptions, string>
	[FeedbackIdInput.InputSignalLevel]: ValueFeedback<ChannelOptions, number>
}

export function getInputFeedbacks(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbackSchemaInput> {
	const { inputCount } = self.mineola
	const { inputSensitivity } = self.mineola.capabilities

	return {
		[FeedbackIdInput.InputMute]: channelBoolean(
			self,
			'Input - Mute',
			'Input',
			inputCount,
			'inputs',
			(i) => self.mineola.inputs.input_mute[i],
		),
		[FeedbackIdInput.InputP48]: channelBoolean(
			self,
			'Input - Phantom Power',
			'Input',
			inputCount,
			'inputs',
			(i) => self.mineola.inputs.input_phantom_power[i],
		),
		[FeedbackIdInput.InputGain]: channelValue(
			self,
			'Input - Gain',
			'Input',
			inputCount,
			'inputs',
			(i) => self.mineola.inputs.input_gain[i],
		),
		[FeedbackIdInput.InputSensitivity]: channelValue(
			self,
			'Input - Sensitivity',
			'Input',
			inputCount,
			'inputs',
			(i) => inputSensitivity[self.mineola.inputs.input_sensitivity[i]],
		),
		[FeedbackIdInput.InputName]: channelValue(
			self,
			'Input - Name',
			'Input',
			inputCount,
			'inputs',
			(i) => self.mineola.inputs.input_name[i],
		),
		[FeedbackIdInput.InputSignalLevel]: channelValue(self, 'Input - Signal Level', 'Input', inputCount, 'levels', (i) =>
			meterLevel(self.mineola.levelsInput[i]),
		),
	}
}

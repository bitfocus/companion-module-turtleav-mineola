import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { OutputLevel } from '../types.js'
import {
	channelBoolean,
	channelValue,
	ensureAllFeedbackKeys,
	meterLevel,
	type BooleanFeedback,
	type ChannelOptions,
	type ValueFeedback,
} from './consts.js'

/**
 * The outputs, which only the Mineolas have. The values are the ids saved against every button using the feedback,
 * so they must never change — they predate the enums, which is why one of them carries a typo.
 */
export enum FeedbackIdOutput {
	OutputMute = 'outputMute',
	OutputMasterOutMember = 'outputMasterOutMember',
	OutputGain = 'outputGain',
	OutputDelay = 'outputDelay',
	OutputName = 'outputName',
	OutputLevel = 'outputlLevel',
	OutputSignalLevel = 'outputSignalLevel',
}

export type FeedbackSchemaOutput = {
	[FeedbackIdOutput.OutputMute]: BooleanFeedback<ChannelOptions>
	[FeedbackIdOutput.OutputMasterOutMember]: BooleanFeedback<ChannelOptions>
	[FeedbackIdOutput.OutputGain]: ValueFeedback<ChannelOptions, number>
	[FeedbackIdOutput.OutputDelay]: ValueFeedback<ChannelOptions, number>
	[FeedbackIdOutput.OutputName]: ValueFeedback<ChannelOptions, string>
	[FeedbackIdOutput.OutputLevel]: ValueFeedback<ChannelOptions, OutputLevel>
	[FeedbackIdOutput.OutputSignalLevel]: ValueFeedback<ChannelOptions, number>
}

export function getOutputFeedbacks(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbackSchemaOutput> {
	if (self.mineola.capabilities.outputs === 0) {
		const none: Partial<CompanionFeedbackDefinitions<FeedbackSchemaOutput>> = {}
		ensureAllFeedbackKeys(none, FeedbackIdOutput)
		return none
	}

	const { outputCount } = self.mineola

	return {
		[FeedbackIdOutput.OutputMute]: channelBoolean(
			self,
			'Output - Mute',
			'Output',
			outputCount,
			'outputs',
			(i) => self.mineola.outputs.output_volume_mute[i],
		),
		[FeedbackIdOutput.OutputMasterOutMember]: channelBoolean(
			self,
			'Output - Master Output Member',
			'Output',
			outputCount,
			'outputs',
			(i) => self.mineola.outputs.master_out_member[i],
		),
		[FeedbackIdOutput.OutputGain]: channelValue(
			self,
			'Output - Gain',
			'Output',
			outputCount,
			'outputs',
			(i) => self.mineola.outputs.output_gain[i],
		),
		[FeedbackIdOutput.OutputDelay]: channelValue(
			self,
			'Output - Delay',
			'Output',
			outputCount,
			'outputs',
			(i) => self.mineola.outputs.output_audio_delay[i],
		),
		[FeedbackIdOutput.OutputName]: channelValue(
			self,
			'Output - Name',
			'Output',
			outputCount,
			'outputs',
			(i) => self.mineola.outputs.output_name[i],
		),
		[FeedbackIdOutput.OutputLevel]: channelValue(
			self,
			'Output - Output Level',
			'Output',
			outputCount,
			'outputs',
			(i) => OutputLevel[self.mineola.outputs.select_level[i]],
		),
		[FeedbackIdOutput.OutputSignalLevel]: channelValue(
			self,
			'Output - Signal Level',
			'Output',
			outputCount,
			'levels',
			(i) => meterLevel(self.mineola.levelsOutput[i]),
		),
	}
}

import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import {
	channelBoolean,
	channelValue,
	type BooleanFeedback,
	type ChannelOptions,
	type ValueFeedback,
} from './consts.js'

/**
 * Presets: the Mineolas have 5, the JEF 8. The values are the ids saved against every button using the feedback, so
 * they must never change.
 */
export enum FeedbackIdPreset {
	PresetValid = 'presetValid',
	PresetName = 'presetName',
}

export type FeedbackSchemaPreset = {
	[FeedbackIdPreset.PresetValid]: BooleanFeedback<ChannelOptions>
	[FeedbackIdPreset.PresetName]: ValueFeedback<ChannelOptions, string>
}

export function getPresetFeedbacks(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbackSchemaPreset> {
	const { presetCount } = self.mineola

	return {
		[FeedbackIdPreset.PresetValid]: channelBoolean(
			self,
			'Preset - Valid',
			'Preset',
			presetCount,
			'presets',
			(i) => self.mineola.presets.valid[i],
		),
		[FeedbackIdPreset.PresetName]: channelValue(
			self,
			'Preset - Name',
			'Preset',
			presetCount,
			'presets',
			(i) => self.mineola.presets.name[i],
		),
	}
}

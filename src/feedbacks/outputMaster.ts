import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import {
	ensureAllFeedbackKeys,
	simpleBoolean,
	simpleValue,
	type BooleanFeedback,
	type NoOptions,
	type ValueFeedback,
} from './consts.js'

/**
 * The output master, which only the Mineolas have. The values are the ids saved against every button using the
 * feedback, so they must never change.
 */
export enum FeedbackIdOutputMaster {
	OutputMasterMute = 'outputMasterMute',
	OutputMasterVolume = 'outputMasterVolume',
}

export type FeedbackSchemaOutputMaster = {
	[FeedbackIdOutputMaster.OutputMasterMute]: BooleanFeedback<NoOptions>
	[FeedbackIdOutputMaster.OutputMasterVolume]: ValueFeedback<NoOptions, number>
}

export function getOutputMasterFeedbacks(
	self: ModuleInstance,
): CompanionFeedbackDefinitions<FeedbackSchemaOutputMaster> {
	if (!self.mineola.capabilities.outputMaster) {
		const none: Partial<CompanionFeedbackDefinitions<FeedbackSchemaOutputMaster>> = {}
		ensureAllFeedbackKeys(none, FeedbackIdOutputMaster)
		return none
	}

	return {
		[FeedbackIdOutputMaster.OutputMasterMute]: simpleBoolean(
			self,
			'Output Master - Mute',
			'outputMaster',
			() => self.mineola.outputMasterMute,
		),
		[FeedbackIdOutputMaster.OutputMasterVolume]: simpleValue(
			self,
			'Output Master - Volume',
			'outputMaster',
			() => self.mineola.outputMasterVolume,
		),
	}
}

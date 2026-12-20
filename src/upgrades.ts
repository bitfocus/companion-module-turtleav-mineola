import {
	FixupNumericOrVariablesValueToExpressions,
	type CompanionMigrationAction,
	type CompanionMigrationFeedback,
	type CompanionStaticUpgradeProps,
	type CompanionStaticUpgradeResult,
	type CompanionStaticUpgradeScript,
	type CompanionUpgradeContext,
} from '@companion-module/base'
import type { ModuleConfig } from './config.js'
import { ActionIdInput, ActionIdOutput, ActionIdOutputMaster, ActionIdPreset, type ActionId } from './actions.js'
import { FeedbackIdInput, FeedbackIdOutput, FeedbackIdPreset, type FeedbackId } from './feedbacks.js'

/**
 * Options that were `textinput`s holding a number (or a variable) before the API 2.0 migration, and are `number`
 * fields since. Frozen history for UpgradeScripts[0]: do not edit to track later changes, add a new script instead.
 */
export const numericActionOptionsApi2: Partial<Record<ActionId, string[]>> = {
	[ActionIdOutputMaster.OutputMasterVolume]: ['volume'],
	[ActionIdOutput.OutputMasterMember]: ['channel'],
	[ActionIdOutput.OutputMute]: ['channel'],
	[ActionIdOutput.OutputGain]: ['channel', 'gain'],
	[ActionIdOutput.OutputDelay]: ['channel', 'delay'],
	[ActionIdOutput.OutputLevel]: ['channel'],
	[ActionIdOutput.OutputName]: ['channel'],
	[ActionIdInput.InputMute]: ['channel'],
	[ActionIdInput.InputPhantom]: ['channel'],
	[ActionIdInput.InputGain]: ['channel', 'gain'],
	[ActionIdInput.InputSensitivity]: ['channel'],
	[ActionIdInput.InputName]: ['channel'],
	[ActionIdPreset.PresetName]: ['channel'],
	[ActionIdPreset.PresetSave]: ['channel'],
	[ActionIdPreset.PresetClear]: ['channel'],
	[ActionIdPreset.PresetRecall]: ['channel'],
}

/** As {@link numericActionOptionsApi2}, for feedbacks. */
export const numericFeedbackOptionsApi2: Partial<Record<FeedbackId, string[]>> = {
	[FeedbackIdInput.InputMute]: ['channel'],
	[FeedbackIdInput.InputP48]: ['channel'],
	[FeedbackIdInput.InputGain]: ['channel'],
	[FeedbackIdInput.InputSensitivity]: ['channel'],
	[FeedbackIdInput.InputName]: ['channel'],
	[FeedbackIdInput.InputSignalLevel]: ['channel'],
	[FeedbackIdOutput.OutputMute]: ['channel'],
	[FeedbackIdOutput.OutputMasterOutMember]: ['channel'],
	[FeedbackIdOutput.OutputGain]: ['channel'],
	[FeedbackIdOutput.OutputDelay]: ['channel'],
	[FeedbackIdOutput.OutputName]: ['channel'],
	[FeedbackIdOutput.OutputLevel]: ['channel'],
	[FeedbackIdOutput.OutputSignalLevel]: ['channel'],
	[FeedbackIdPreset.PresetValid]: ['channel'],
	[FeedbackIdPreset.PresetName]: ['channel'],
}

/**
 * Converts the listed options in place. Returns whether anything changed — the helper always hands back a fresh
 * object, so compare contents rather than identity, or every untouched action would be reported as updated.
 */
function fixupNumericOptions(item: CompanionMigrationAction | CompanionMigrationFeedback, keys?: string[]): boolean {
	if (!keys) return false
	let changed = false
	for (const key of keys) {
		const current = item.options[key]
		const fixed = FixupNumericOrVariablesValueToExpressions(current)
		if (fixed?.isExpression !== current?.isExpression || fixed?.value !== current?.value) {
			item.options[key] = fixed
			changed = true
		}
	}
	return changed
}

export const UpgradeScripts: CompanionStaticUpgradeScript<ModuleConfig>[] = [
	/*
	 * Place your upgrade scripts here
	 * Remember that once it has been added it cannot be removed!
	 */

	// 0: API 2.0 — numeric textinputs (channel, volume, gain, delay) became number fields.
	// "3" becomes 3, "$(local:ch)" becomes an expression, anything else is wrapped in parseVariables().
	function (
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig, undefined>,
	): CompanionStaticUpgradeResult<ModuleConfig, undefined> {
		return {
			updatedConfig: null,
			updatedActions: props.actions.filter((action) =>
				fixupNumericOptions(action, numericActionOptionsApi2[action.actionId as ActionId]),
			),
			updatedFeedbacks: props.feedbacks.filter((feedback) =>
				fixupNumericOptions(feedback, numericFeedbackOptionsApi2[feedback.feedbackId as FeedbackId]),
			),
		}
	},
]

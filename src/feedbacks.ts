import type ModuleInstance from './main.js'
import { getInputFeedbacks, type FeedbackSchemaInput } from './feedbacks/input.js'
import { getOutputFeedbacks, type FeedbackSchemaOutput } from './feedbacks/output.js'
import { getOutputMasterFeedbacks, type FeedbackSchemaOutputMaster } from './feedbacks/outputMaster.js'
import { getPresetFeedbacks, type FeedbackSchemaPreset } from './feedbacks/preset.js'
import { getSystemFeedbacks, type FeedbackSchemaSystem } from './feedbacks/system.js'

export { FeedbackIdInput } from './feedbacks/input.js'
export { FeedbackIdOutput } from './feedbacks/output.js'
export { FeedbackIdOutputMaster } from './feedbacks/outputMaster.js'
export { FeedbackIdPreset } from './feedbacks/preset.js'
export { FeedbackIdSystem } from './feedbacks/system.js'

export type FeedbackSchema = FeedbackSchemaInput &
	FeedbackSchemaOutput &
	FeedbackSchemaOutputMaster &
	FeedbackSchemaPreset &
	FeedbackSchemaSystem

/** Any feedback's id */
export type FeedbackId = keyof FeedbackSchema

export function UpdateFeedbacks(self: ModuleInstance): void {
	self.setFeedbackDefinitions({
		...getSystemFeedbacks(self),
		...getOutputMasterFeedbacks(self),
		...getInputFeedbacks(self),
		...getOutputFeedbacks(self),
		...getPresetFeedbacks(self),
	})
}

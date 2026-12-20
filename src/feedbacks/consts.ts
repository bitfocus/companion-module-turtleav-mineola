import {
	combineRgb,
	type CompanionBooleanFeedbackDefinition,
	type CompanionFeedbackDefinitions,
	type CompanionFeedbackInfo,
	type CompanionFeedbackSchema,
	type CompanionOptionValues,
	type CompanionValueFeedbackDefinition,
	type JsonValue,
} from '@companion-module/base'
import type ModuleInstance from '../main.js'
import type { MineolaStateEvent } from '../mineola.js'
import { ChannelOption } from '../options.js'

export type NoOptions = Record<string, never>
export type ChannelOptions = { channel: number }
export type BooleanFeedback<TOptions> = { type: 'boolean'; options: TOptions }
export type ValueFeedback<TOptions, TResult extends JsonValue> = { type: 'value'; options: TOptions; result: TResult }

type SubscriptionKey = MineolaStateEvent
type ChannelType = 'Input' | 'Output' | 'Preset'

const defaultStyle = {
	bgcolor: combineRgb(255, 0, 0),
	color: combineRgb(0, 0, 0),
}

/**
 * Registers the feedback against the data it reads. Polling only fetches data something is subscribed to.
 * API 2.x removed the feedback `subscribe` hook, so this runs from inside `callback` — a feedback being evaluated
 * is one in use, and re-registering on every check means it can't drift out of the set while still on a button.
 */
function feedbackSubscribe(self: ModuleInstance, key: SubscriptionKey, feedback: CompanionFeedbackInfo): void {
	self.feedbackSubscriptions[key].add(feedback.id)
}

const feedbackUnsubscribe =
	(self: ModuleInstance, key: SubscriptionKey) =>
	(feedback: CompanionFeedbackInfo): void => {
		self.feedbackSubscriptions[key].delete(feedback.id)
	}

/** Validates a 1-based channel option and returns the 0-based index into the state arrays. */
function getChannelIndex(options: ChannelOptions, name: ChannelType, count: number): number {
	const channel = Number(options.channel)
	if (Number.isNaN(channel)) throw new Error(`${name} is a NaN`)
	if (channel < 1) throw new Error(`${name} is a out of range (below 1): ${channel}`)
	if (channel > count) throw new Error(`${name} is a out of range (above ${count}): ${channel}`)
	return channel - 1
}

/** Current names for a channel dropdown's labels. Read at build time — definitions are rebuilt on channelNames. */
function channelNames(self: ModuleInstance, channelType: ChannelType): readonly string[] {
	switch (channelType) {
		case 'Input':
			return self.mineola.inputs.input_name
		case 'Output':
			return self.mineola.outputs.output_name
		case 'Preset':
			return self.mineola.presets.name
	}
}

export function simpleBoolean(
	self: ModuleInstance,
	name: string,
	key: SubscriptionKey,
	getValue: () => boolean,
): CompanionBooleanFeedbackDefinition<NoOptions> {
	return {
		type: 'boolean',
		name,
		defaultStyle,
		options: [],
		callback: (feedback) => {
			feedbackSubscribe(self, key, feedback)
			return getValue()
		},
		unsubscribe: feedbackUnsubscribe(self, key),
	}
}

export function simpleValue<TResult extends JsonValue>(
	self: ModuleInstance,
	name: string,
	key: SubscriptionKey,
	getValue: () => TResult,
): CompanionValueFeedbackDefinition<NoOptions, TResult> {
	return {
		type: 'value',
		name,
		options: [],
		callback: (feedback) => {
			feedbackSubscribe(self, key, feedback)
			return getValue()
		},
		unsubscribe: feedbackUnsubscribe(self, key),
	}
}

export function channelBoolean(
	self: ModuleInstance,
	name: string,
	channelType: ChannelType,
	count: number,
	key: SubscriptionKey,
	getValue: (index: number) => boolean,
): CompanionBooleanFeedbackDefinition<ChannelOptions> {
	return {
		type: 'boolean',
		name,
		defaultStyle,
		options: [ChannelOption(channelNames(self, channelType), channelType)],
		callback: (feedback) => {
			// Subscribe before validating, so a feedback with a bad channel still keeps its data polled
			feedbackSubscribe(self, key, feedback)
			return getValue(getChannelIndex(feedback.options, channelType, count))
		},
		unsubscribe: feedbackUnsubscribe(self, key),
	}
}

export function channelValue<TResult extends JsonValue>(
	self: ModuleInstance,
	name: string,
	channelType: ChannelType,
	count: number,
	key: SubscriptionKey,
	getValue: (index: number) => TResult,
): CompanionValueFeedbackDefinition<ChannelOptions, TResult> {
	return {
		type: 'value',
		name,
		options: [ChannelOption(channelNames(self, channelType), channelType)],
		callback: (feedback) => {
			feedbackSubscribe(self, key, feedback)
			return getValue(getChannelIndex(feedback.options, channelType, count))
		},
		unsubscribe: feedbackUnsubscribe(self, key),
	}
}

/** A meter reading rounded to 2 decimals, or -200 before the first reading arrives */
export function meterLevel(level: number | undefined): number {
	return Math.round((level ?? -200) * 100) / 100
}

/**
 * Sets every feedback of a category that wasn't defined to undefined, which Companion takes as not offered. Each
 * category defines only what the model has, and the definitions must have every key of the schema
 */
export function ensureAllFeedbackKeys<
	TSchema extends Record<string, CompanionFeedbackSchema<CompanionOptionValues>>,
	TEnum extends Record<string, keyof TSchema & string>,
>(
	feedbacks: Partial<CompanionFeedbackDefinitions<TSchema>>,
	feedbackIds: TEnum,
): asserts feedbacks is CompanionFeedbackDefinitions<TSchema> {
	for (const key of Object.values(feedbackIds)) {
		if (!(key in feedbacks)) (feedbacks as Record<string, unknown>)[key] = undefined
	}
}

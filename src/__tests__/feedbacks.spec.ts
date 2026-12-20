import { describe, expect, it, vi } from 'vitest'
import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import {
	FeedbackIdInput,
	FeedbackIdOutput,
	FeedbackIdOutputMaster,
	FeedbackIdPreset,
	FeedbackIdSystem,
	UpdateFeedbacks,
	type FeedbackSchema,
} from '../feedbacks.js'
import type ModuleInstance from '../main.js'
import type { Mineola } from '../mineola.js'
import { createJef, createMineola2x2 } from './fixtures.js'

function build(mineola: Mineola) {
	const setFeedbackDefinitions = vi.fn<(defs: CompanionFeedbackDefinitions<FeedbackSchema>) => void>()
	const feedbackSubscriptions = Object.fromEntries(
		['inputs', 'outputs', 'presets', 'information', 'power', 'outputMaster', 'levels'].map((key) => [key, new Set()]),
	)
	const self = { mineola, setFeedbackDefinitions, feedbackSubscriptions } as unknown as ModuleInstance
	UpdateFeedbacks(self)
	return setFeedbackDefinitions.mock.calls[0][0]
}

/** Runs a feedback's callback for channel 1, as Companion would */
function check(defs: CompanionFeedbackDefinitions<FeedbackSchema>, id: keyof FeedbackSchema): unknown {
	const def = defs[id]
	if (!def) throw new Error(`${id} has no definition`)
	return def.callback(
		{ id: 'fb-1', controlId: 'bank-1', feedbackId: id, options: { channel: 1 } } as never,
		{ signal: new AbortController().signal } as never,
	)
}

describe('JEF feedbacks', () => {
	it('offers no output or output master feedbacks', () => {
		const defs = build(createJef())
		const offered = Object.entries(defs)
			.filter(([, def]) => def !== undefined)
			.map(([id]) => id)
			.sort()

		expect(offered).toEqual(
			[
				...Object.values(FeedbackIdInput),
				...Object.values(FeedbackIdPreset),
				...Object.values(FeedbackIdSystem),
			].sort(),
		)
		for (const id of [...Object.values(FeedbackIdOutput), ...Object.values(FeedbackIdOutputMaster)]) {
			expect(defs, id).toHaveProperty(id, undefined)
		}
	})

	it('reads its input and power state', () => {
		const defs = build(createJef())

		expect(check(defs, FeedbackIdInput.InputGain)).toBe(-44.4)
		expect(check(defs, FeedbackIdInput.InputName)).toBe('MIC IN 1')
		expect(check(defs, FeedbackIdSystem.Power)).toBe(true)
		expect(check(defs, FeedbackIdSystem.InfoModel)).toBe('TAV-JEF')
	})

	it('names sensitivity with the JEF labels', () => {
		const mineola = createJef()
		const defs = build(mineola)

		expect(check(defs, FeedbackIdInput.InputSensitivity)).toBe('0dBu')
		mineola.inputSensitivity = { source: 0, sensitivity: 2 }
		expect(check(defs, FeedbackIdInput.InputSensitivity)).toBe('-20dBu')
	})
})

describe('Mineola feedbacks', () => {
	it('still name sensitivity with the Mineola labels', () => {
		const mineola = createMineola2x2()
		const defs = build(mineola)

		mineola.inputSensitivity = { source: 0, sensitivity: 2 }
		expect(check(defs, FeedbackIdInput.InputSensitivity)).toBe('+4dBu')
	})
})

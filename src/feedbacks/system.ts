import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { simpleBoolean, simpleValue, type BooleanFeedback, type NoOptions, type ValueFeedback } from './consts.js'

/**
 * Power and device information, which every model reports. The values are the ids saved against every button using
 * the feedback, so they must never change — they predate the enums, which is why one of them carries a typo.
 */
export enum FeedbackIdSystem {
	Power = 'power',
	InfoModel = 'infoModel',
	InfoVersion = 'infoVersion',
	InfoMcuVersion = 'infoMcuVersion',
	InfoDepSdk = 'infodepsdk',
	InfoHostName = 'infoHostName',
	InfoMacPrimary = 'infoMacPri',
	InfoMacSecondary = 'infoMacSec',
	InfoIpPrimary = 'infoIpPri',
	InfoIpSecondary = 'infoIpSec',
}

export type FeedbackSchemaSystem = {
	[FeedbackIdSystem.Power]: BooleanFeedback<NoOptions>
	[FeedbackIdSystem.InfoModel]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoVersion]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoMcuVersion]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoDepSdk]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoHostName]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoMacPrimary]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoMacSecondary]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoIpPrimary]: ValueFeedback<NoOptions, string>
	[FeedbackIdSystem.InfoIpSecondary]: ValueFeedback<NoOptions, string>
}

export function getSystemFeedbacks(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbackSchemaSystem> {
	return {
		[FeedbackIdSystem.Power]: simpleBoolean(self, 'Power', 'power', () => self.mineola.power),
		[FeedbackIdSystem.InfoModel]: simpleValue(
			self,
			'Information - Model Name',
			'information',
			() => self.mineola.info.model_name,
		),
		[FeedbackIdSystem.InfoVersion]: simpleValue(
			self,
			'Information - Version',
			'information',
			() => self.mineola.info.version,
		),
		[FeedbackIdSystem.InfoMcuVersion]: simpleValue(
			self,
			'Information - MCU Version',
			'information',
			() => self.mineola.info.mcu_version,
		),
		[FeedbackIdSystem.InfoDepSdk]: simpleValue(
			self,
			'Information - DEP SDK',
			'information',
			() => self.mineola.info.depsdk,
		),
		[FeedbackIdSystem.InfoHostName]: simpleValue(
			self,
			'Information - Hostname',
			'information',
			() => self.mineola.info.ip_hostname,
		),
		[FeedbackIdSystem.InfoMacPrimary]: simpleValue(
			self,
			'Information - MAC Address Primary',
			'information',
			() => self.mineola.info.mac_address,
		),
		[FeedbackIdSystem.InfoMacSecondary]: simpleValue(
			self,
			'Information - MAC Address Secondary',
			'information',
			() => self.mineola.info.secondary_mac_address,
		),
		[FeedbackIdSystem.InfoIpPrimary]: simpleValue(
			self,
			'Information - IP Address Primary',
			'information',
			() => self.mineola.info.ip_address,
		),
		[FeedbackIdSystem.InfoIpSecondary]: simpleValue(
			self,
			'Information - IP Address Secondary',
			'information',
			() => self.mineola.info.secondary_ip_address,
		),
	}
}

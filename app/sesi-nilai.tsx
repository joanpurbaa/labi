import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../components/Icon";
import { AppHeader } from "../components/ui/AppHeader";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { FadeIn } from "../components/ui/FadeIn";
import { IconBadge } from "../components/ui/IconBadge";
import { StatusChip } from "../components/ui/StatusChip";
import {
	colors,
	layout,
	radii,

	spacing,
	type,
} from "../constants/theme";
import * as api from "../lib/api";
import type {
	AssessmentItemIn,
	AssessmentStatus,
	IuSuggestionRead,
	StoryDetail,
	TranscriptRead,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import { successHaptic, tapHaptic } from "../lib/haptics";

const STATUS_OPTIONS: {
	value: AssessmentStatus;
	label: string;
	bg: string;
	fg: string;
}[] = [
		{ value: "met", label: "Diingat", bg: colors.leafSoft, fg: colors.leafDark },
		{ value: "not_met", label: "Belum", bg: colors.dangerSoft, fg: colors.danger },
	];

function isAssessmentStatus(value: string): value is AssessmentStatus {
	return value === "met" || value === "not_met" || value === "unclear";
}

function toBinaryStatus(status: AssessmentStatus): AssessmentStatus {
	return status === "unclear" ? "not_met" : status;
}

function sanitizeStatuses(
	statuses: Record<number, AssessmentStatus>,
): Record<number, AssessmentStatus> {
	return Object.fromEntries(
		Object.entries(statuses).map(([key, status]) => [
			key,
			toBinaryStatus(status),
		]),
	) as Record<number, AssessmentStatus>;
}

export default function SesiNilaiScreen() {
	const router = useRouter();
	const { sessionId, storyId } = useLocalSearchParams<{
		sessionId: string;
		storyId: string;
	}>();
	const { token } = useAuth();

	const [story, setStory] = useState<StoryDetail | null>(null);
	const [transcript, setTranscript] = useState<TranscriptRead | null>(null);
	const [suggestions, setSuggestions] = useState<Record<number, IuSuggestionRead>>({});
	const [statuses, setStatuses] = useState<Record<number, AssessmentStatus>>({});
	const [changedIds, setChangedIds] = useState<number[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [draftSaved, setDraftSaved] = useState(false);

	const numericStoryId = Number(storyId);
	const numericSessionId = Number(sessionId);

	useEffect(() => {
		let active = true;
		const controller = new AbortController();
		if (!token || !Number.isFinite(numericSessionId)) {
			return;
		}
		(async () => {
			try {
				const session = await api.getSession(token, numericSessionId, controller.signal);
				if (session.status === "completed") {
					router.replace({ pathname: "/sesi-hasil", params: { sessionId: String(numericSessionId) } });
					return;
				}
				if (session.status === "created") {
					router.replace({ pathname: "/sesi-bercerita", params: { sessionId: String(numericSessionId), storyId: String(session.story_id) } });
					return;
				}
				const [detail, analysis] = await Promise.all([
					api.getStory(token, Number.isFinite(numericStoryId) ? numericStoryId : session.story_id, controller.signal),
					api.getAnalysis(token, numericSessionId, controller.signal),
				]);
				if (analysis.status !== "completed") {
					router.replace({ pathname: "/sesi-proses", params: { sessionId: String(numericSessionId), storyId: String(session.story_id) } });
					return;
				}
				// Transkrip HANYA diambil setelah status completed.
				const transcriptData = await api.getTranscript(token, numericSessionId, controller.signal).catch(() => null);
				if (active) {
					setStory(detail);
					setTranscript(transcriptData);
				}
				const suggestionsById = Object.fromEntries(analysis.iu_suggestions.map((item) => [item.iu_id, item]));
				const stored = await AsyncStorage.getItem(`@labi/assessment/${numericSessionId}`);
				const draft = stored ? JSON.parse(stored) as { statuses?: Record<number, AssessmentStatus>; changedIds?: number[]; applied?: boolean } : null;
				if (active) {
					setSuggestions(suggestionsById);
					const suggestedStatuses = sanitizeStatuses(
						Object.fromEntries(
							analysis.iu_suggestions
								.filter((item) => isAssessmentStatus(item.suggested_status))
								.map((item) => [item.iu_id, item.suggested_status as AssessmentStatus]),
						),
					);
					setStatuses(
						draft?.statuses ? sanitizeStatuses(draft.statuses) : suggestedStatuses,
					);
					setChangedIds(draft?.changedIds ?? []);
					setDraftSaved(Boolean(draft?.applied));
				}
			} catch (err) {
				if (active && !api.isAbortError(err)) setError(api.errorMessage(err));
			}
		})();
		return () => {
			active = false;
			controller.abort();
		};
	}, [token, numericStoryId, numericSessionId, router]);

	const setStatus = (iuId: number, status: AssessmentStatus) => {
		tapHaptic();
		setStatuses((current) => ({ ...current, [iuId]: status }));
		setChangedIds((current) => current.includes(iuId) ? current : [...current, iuId]);
		setDraftSaved(false);
	};

	const assessmentItems = (): AssessmentItemIn[] => (story?.ius ?? []).map((iu) => ({
		iu_id: iu.id,
		status: toBinaryStatus(statuses[iu.id] ?? "not_met"),
		evidence_note: suggestions[iu.id]?.evidence_quote ?? undefined,
	}));

	const saveDraft = async () => {
		if (!token || !story || saving) {
			return;
		}
		if (!Number.isFinite(numericSessionId)) {
			setError("Sesi tidak ditemukan.");
			return;
		}
		setSaving(true);
		setError(null);
		try {
			await api.putAssessment(token, numericSessionId, assessmentItems());
			await AsyncStorage.setItem(`@labi/assessment/${numericSessionId}`, JSON.stringify({ statuses, changedIds, applied: true }));
			setDraftSaved(true);
		} catch (err) {
			setError(api.errorMessage(err));
		} finally {
			setSaving(false);
		}
	};

	const acceptSuggestions = async () => {
		if (!token || saving || !Number.isFinite(numericSessionId)) {
			return;
		}
		setSaving(true);
		setError(null);
		try {
			await api.applyIuSuggestions(token, numericSessionId);
			const next = sanitizeStatuses(
				Object.fromEntries(
					Object.values(suggestions)
						.filter((item) => isAssessmentStatus(item.suggested_status))
						.map((item) => [item.iu_id, item.suggested_status as AssessmentStatus]),
				),
			);
			setStatuses(next);
			setChangedIds([]);
			await AsyncStorage.setItem(`@labi/assessment/${numericSessionId}`, JSON.stringify({ statuses: next, changedIds: [], applied: true }));
			setDraftSaved(true);
		} catch (err) {
			setError(`${api.errorMessage(err)} Kamu tetap bisa menilai tiap bagian secara manual.`);
		} finally {
			setSaving(false);
		}
	};

	const complete = async () => {
		if (!token || !story || saving || !Number.isFinite(numericSessionId)) return;
		// Semua item dijamin biner (met/not_met): saran unclear di-fallback
		// saat dimuat, jadi kunci langsung kirim PUT lalu complete.
		setSaving(true);
		setError(null);
		try {
			if (!draftSaved) {
				await api.putAssessment(token, numericSessionId, assessmentItems());
				await AsyncStorage.setItem(`@labi/assessment/${numericSessionId}`, JSON.stringify({ statuses, changedIds, applied: true }));
			}
			await api.completeSession(token, numericSessionId, true);
			successHaptic();
			router.replace({ pathname: "/sesi-hasil", params: { sessionId: String(numericSessionId) } });
		} catch (err) {
			setError(api.errorMessage(err));
		} finally {
			setSaving(false);
		}
	};

	const hasSuggestions = Object.keys(suggestions).length > 0;

	const loading = story === null && error === null;
	const metCount = Object.values(statuses).filter((s) => s === "met").length;
	const totalIus = story?.ius.length ?? 0;

	return (
		<SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
			<AppHeader title="Nilai cerita" onBack={() => router.back()} />

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
			>
				{story ? (
					<FadeIn>
						<Card variant="warm" style={styles.summaryCard}>
							<View style={styles.summaryRow}>
								<View style={styles.summaryBadge}>
									<Icon name="check" size={16} color={colors.primary} />
									<Text style={[type.bodyStrong, styles.summaryTitle]}>
										{metCount} dari {totalIus} Bagian Diingat
									</Text>
								</View>
								<Text style={[type.small, styles.summaryHint]}>
									Periksa & sesuaikan hasil transkrip AI
								</Text>
							</View>
						</Card>
					</FadeIn>
				) : null}

				{transcript ? (
					<FadeIn delay={60}>
						<Card style={styles.transcriptCard}>
							<View style={styles.transcriptHeader}>
								<IconBadge icon="mic" tone="primary" size={32} />
								<Text style={[type.bodyStrong, styles.transcriptTitle]}>
									Cerita yang terdengar
								</Text>
							</View>
							<Text style={[type.body, styles.transcriptText]}>{transcript.text}</Text>
						</Card>
					</FadeIn>
				) : null}

				{error ? (
					<View style={styles.error}>
						<Icon name="info" size={18} color={colors.danger} />
						<Text style={[type.body, styles.errorText]}>{error}</Text>
					</View>
				) : null}

				{loading ? (
					<View style={styles.loading}>
						<ActivityIndicator color={colors.primary} />
					</View>
				) : null}

				{story
					? story.ius.map((iu, index) => {
						const selected = toBinaryStatus(statuses[iu.id] ?? "not_met");
						const aiUnsure = suggestions[iu.id]?.suggested_status === "unclear";
						const isMet = selected === "met";
						return (
							<FadeIn key={iu.id} delay={(index + 2) * 40}>
								<Card style={[
									styles.iuCard,
									isMet ? styles.iuCardMet : styles.iuCardNotMet,
								]}>
									<View style={styles.iuHeaderRow}>
										<View style={[styles.iuIndexBadge, isMet ? styles.indexMet : styles.indexNotMet]}>
											<Text style={[type.small, styles.indexText]}>{index + 1}</Text>
										</View>
										<Text style={[type.bodyStrong, styles.iuTitle]}>
											{iu.description}
										</Text>
									</View>

									{aiUnsure && !changedIds.includes(iu.id) ? (
										<View style={styles.unsureRow}>
											<StatusChip tone="watch" label="AI ragu-ragu · Mohon cek" />
										</View>
									) : null}

									{suggestions[iu.id] && !changedIds.includes(iu.id) ? (
										<View style={styles.suggestionTagRow}>
											<Icon name="sparkles" size={13} color={colors.primary} />
											<Text style={[type.small, styles.suggestionLabel]}>Saran otomatis</Text>
										</View>
									) : null}

									{suggestions[iu.id]?.evidence_quote ? (
										<View style={styles.evidenceWrap}>
											<Icon name="waveform" size={14} color={colors.primary} />
											<Text style={[type.small, styles.evidence]}>
												“{suggestions[iu.id].evidence_quote}”
											</Text>
										</View>
									) : null}

									<View style={styles.options}>
										{STATUS_OPTIONS.map((option) => {
											const active = selected === option.value;
											return (
												<Pressable
													key={option.value}
													accessibilityRole="button"
													accessibilityState={{ selected: active }}
													onPress={() => setStatus(iu.id, option.value)}
													style={[
														styles.option,
														active
															? { backgroundColor: option.bg, borderColor: option.fg }
															: styles.optionIdle,
													]}
												>
													<View style={styles.optionContent}>
														{active ? (
															<Icon
																name={option.value === "met" ? "check" : "info"}
																size={16}
																color={option.fg}
															/>
														) : null}
														<Text
															style={[
																type.bodyStrong,
																styles.optionText,
																active ? { color: option.fg } : null,
															]}
														>
															{option.label}
														</Text>
													</View>
												</Pressable>
											);
										})}
									</View>
								</Card>
							</FadeIn>
						);
					})
					: null}
			</ScrollView>

			<View style={styles.footer}>
				{hasSuggestions ? (
					<Button
						label={draftSaved && changedIds.length === 0 ? "Saran otomatis tersimpan" : "Gunakan saran otomatis"}
						variant="secondary"
						icon="sparkles"
						fullWidth
						disabled={saving}
						onPress={acceptSuggestions}
						style={styles.suggestionButton}
					/>
				) : null}

				<Button
					label="Kunci sesi & simpan hasil"
					size="large"
					icon="check"
					fullWidth
					loading={saving}
					disabled={story === null || saving}
					onPress={complete}
				/>

				<Button
					label={saving ? "Menyimpan…" : "Simpan draf (Lanjut nanti)"}
					variant="ghost"
					fullWidth
					disabled={story === null || saving}
					onPress={saveDraft}
				/>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: {
		flex: 1,
		backgroundColor: colors.background,
	},
	content: {
		paddingHorizontal: layout.screenPadding,
		paddingBottom: spacing.xxxl,
	},
	intro: {
		color: colors.textSecondary,
		marginBottom: spacing.lg,
	},
	summaryCard: {
		marginBottom: 16,
		padding: 14,
	},
	summaryRow: {
		gap: 4,
	},
	summaryBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	summaryTitle: {
		color: colors.primaryDark,
		fontSize: 16,
	},
	summaryHint: {
		color: colors.textSecondary,
	},
	transcriptCard: {
		marginBottom: spacing.lg,
		padding: 16,
	},
	transcriptHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		marginBottom: 8,
	},
	transcriptTitle: {
		color: colors.textPrimary,
		fontSize: 15,
	},
	transcriptText: {
		color: colors.textSecondary,
		lineHeight: 22,
	},
	iuCard: {
		marginBottom: 12,
		padding: 16,
		borderLeftWidth: 4,
	},
	iuCardMet: {
		borderLeftColor: colors.leaf,
	},
	iuCardNotMet: {
		borderLeftColor: colors.danger,
	},
	iuHeaderRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 10,
	},
	iuIndexBadge: {
		width: 24,
		height: 24,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		marginTop: 1,
	},
	indexMet: {
		backgroundColor: colors.leafSoft,
	},
	indexNotMet: {
		backgroundColor: colors.dangerSoft,
	},
	indexText: {
		color: colors.textPrimary,
		fontWeight: "700",
		fontSize: 12,
	},
	iuTitle: {
		color: colors.textPrimary,
		flex: 1,
		fontSize: 15,
		lineHeight: 21,
	},
	unsureRow: {
		alignItems: "flex-start",
		marginTop: 8,
		marginLeft: 34,
	},
	suggestionTagRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginTop: 6,
		marginLeft: 34,
	},
	suggestionLabel: {
		color: colors.primary,
		fontWeight: "600",
	},
	evidenceWrap: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
		marginTop: 10,
		marginLeft: 34,
		padding: 10,
		borderRadius: radii.sm,
		backgroundColor: colors.surfaceWarm,
	},
	evidence: {
		flex: 1,
		color: colors.textSecondary,
		fontStyle: "italic",
		lineHeight: 18,
	},
	options: {
		flexDirection: "row",
		gap: 10,
		marginTop: 14,
		marginLeft: 34,
	},
	option: {
		flex: 1,
		minHeight: 46,
		borderRadius: radii.sm,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1.5,
	},
	optionContent: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	optionIdle: {
		backgroundColor: colors.surface,
		borderColor: colors.borderStrong,
	},
	optionText: {
		color: colors.textSecondary,
		fontSize: 14,
	},
	loading: {
		paddingVertical: spacing.xxxl,
	},
	error: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
		padding: 14,
		borderRadius: radii.cardSmall,
		backgroundColor: colors.dangerSoft,
		marginBottom: spacing.lg,
	},
	errorText: {
		flex: 1,
		color: colors.danger,
	},
	footer: {
		paddingHorizontal: layout.screenPadding,
		paddingTop: spacing.md,
		paddingBottom: spacing.md,
		gap: 12,
	},
	suggestionButton: {
		marginBottom: 0,
	},
	pressed: {
		opacity: 0.7,
	},
});

import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../../components/Icon";
import { Icon3D } from "../../components/icons/Icon3D";
import { Mascot } from "../../components/mascot/Mascot";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { FadeIn } from "../../components/ui/FadeIn";
import { IconBadge } from "../../components/ui/IconBadge";
import { ProgressRing } from "../../components/ui/ProgressRing";
import { StatusChip } from "../../components/ui/StatusChip";
import {
	colors,
	layout,
	radii,
	spacing,
	type,
} from "../../constants/theme";
import * as api from "../../lib/api";
import type { SessionHistoryItem } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatName } from "../../lib/formatName";
import { TOPIC_OPTIONS } from "../../lib/survivorOptions";
import type { IconName } from "../../components/Icon";
import {
	formatSessionDate,
	recallLabel,
	recallTone,
} from "../../lib/sessionDisplay";

const TOPIC_PROMPTS: Record<string, string> = {
	family: "Siapa yang terakhir datang berkunjung?",
	hobbies: "Kegiatan apa yang paling disukai akhir-akhir ini?",
	food: "Masakan apa yang paling disukai akhir-akhir ini?",
	daily_activities: "Apa yang tadi dikerjakan setelah bangun tidur?",
	memories: "Ada acara lama yang masih diingat?",
	other: "Hal apa yang ingin diobrolkan hari ini?",
};

const TOPIC_ICONS: Record<string, IconName> = {
	family: "heart",
	hobbies: "sparkles",
	food: "smile",
	daily_activities: "clock",
	memories: "book",
	other: "session",
};

type TopicIdea = {
	id: string;
	title: string;
	prompt: string;
	icon: IconName;
};

function topicsFor(values: string[] | undefined): TopicIdea[] {
	if (!values || values.length === 0) {
		return [];
	}
	return values.flatMap((value) => {
		const label = TOPIC_OPTIONS.find((option) => option.value === value)?.label;
		if (!label) {
			return [];
		}
		return [
			{
				id: value,
				title: label,
				prompt: TOPIC_PROMPTS[value] ?? "Apa yang ingin diobrolkan hari ini?",
				icon: TOPIC_ICONS[value] ?? "sparkles",
			},
		];
	});
}

const WEEKLY_TARGET = 4;
const TONE_TO_BADGE = {
	stable: "leaf",
	watch: "accent",
	consult: "orange",
} as const;

export default function SesiScreen() {
	const { token, survivorProfile } = useAuth();
	const survivorName = formatName(survivorProfile?.survivorNickname ?? "penyintas");

	const [sessions, setSessions] = useState<SessionHistoryItem[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let active = true;
		if (!token) {
			return;
		}
		(async () => {
			try {
				const loaded = await api.listSessions(token, {
					page: 1,
					page_size: 20,
				});
				if (active) {
					setSessions(loaded.data);
				}
			} catch (err) {
				if (active) {
					setError(api.errorMessage(err));
				}
			}
		})();
		return () => {
			active = false;
		};
	}, [token]);

	const recent = (sessions ?? []).slice(0, 3);
	const doneCount = (sessions ?? []).filter(
		(session) => session.completed_at,
	).length;
	const progress = Math.min(doneCount / WEEKLY_TARGET, 1);
	const topics = topicsFor(survivorProfile?.preferredTopics);

	return (
		<SafeAreaView style={styles.safe} edges={["top"]}>
			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
			>
				<FadeIn>
					<View style={styles.headerRow}>
						<View style={styles.headerTextWrap}>
							<Text style={[type.h2, styles.pageTitle]}>Sesi komunikasi</Text>
							<Text style={[type.body, styles.pageSub]}>
								Latihan bercerita bersama {survivorName}, kapan pun ia siap.
							</Text>
						</View>
						<View style={styles.headerIconTile}>
							<Icon3D name="studio-microphone" size={44} />
						</View>
					</View>
				</FadeIn>

				<FadeIn delay={60}>
					<Card variant="hero" style={styles.heroCard}>
						<View style={styles.heroTop}>
							<ProgressRing progress={progress} size={118}>
								<Text style={[type.display, styles.ringValue]}>
									{doneCount}
								</Text>
								<Text style={[type.small, styles.ringLabel]}>
									dari {WEEKLY_TARGET}
								</Text>
							</ProgressRing>
							<View style={styles.heroSide}>
								<View style={styles.targetBadge}>
									<Icon name="sparkles" size={14} color={colors.primary} />
									<Text style={[type.small, styles.targetBadgeText]}>Target Mingguan</Text>
								</View>
								<Text style={[type.bodyStrong, styles.heroSideTitle]}>
									{doneCount >= WEEKLY_TARGET
										? "Target tercapai!"
										: `${doneCount} dari ${WEEKLY_TARGET} sesi selesai`}
								</Text>
								<Text style={[type.small, styles.heroSideText]}>
									{doneCount >= WEEKLY_TARGET
										? "Hebat! Rutinitas bercerita sudah terjaga minggu ini."
										: `Butuh ${Math.max(WEEKLY_TARGET - doneCount, 0)} sesi lagi untuk menjaga kelancaran bicara.`}
								</Text>
							</View>
						</View>
						<Button
							label={`Mulai sesi bersama ${survivorName}`}
							icon="mic"
							size="large"
							fullWidth
							onPress={() => router.push("/sesi-pilih")}
							style={styles.heroButton}
						/>
					</Card>
				</FadeIn>

				<FadeIn delay={120}>
					<View style={styles.section}>
						<View style={styles.sectionHead}>
							<View style={styles.sectionTitleRow}>
								<Icon name="history" size={20} color={colors.primary} />
								<Text style={[type.h3, styles.sectionTitle]}>
									Sesi terakhir
								</Text>
							</View>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel="Lihat semua riwayat"
								onPress={() => router.push("/riwayat")}
								style={({ pressed }) => [styles.seeAllBtn, pressed && styles.pressed]}
							>
								<Text style={[type.small, styles.link]}>Lihat semua</Text>
								<Icon name="chevron" size={14} color={colors.primary} />
							</Pressable>
						</View>
						{sessions === null && !error ? (
							<View style={styles.loadingRow}>
								<ActivityIndicator color={colors.primary} />
							</View>
						) : null}
						{error ? (
							<Text style={[type.small, styles.emptyText]}>{error}</Text>
						) : null}
						{sessions && recent.length === 0 ? (
							<Card style={styles.emptyCard}>
								<Text style={[type.small, styles.emptyText]}>
									Belum ada sesi tersimpan. Mulai latihan pertama di atas!
								</Text>
							</Card>
						) : null}
						{recent.map((session) => (
							<Pressable
								key={session.id}
								accessibilityRole="button"
								accessibilityLabel={`Detail sesi ${formatSessionDate(session.completed_at)}`}
								onPress={() =>
									router.push({
										pathname: "/sesi-detail",
										params: { id: String(session.id) },
									})
								}
								style={({ pressed }) => [pressed && styles.pressed]}
							>
								<Card style={styles.sessionCard}>
									<View style={styles.sessionRow}>
										<IconBadge
											icon="session"
											tone={
												TONE_TO_BADGE[
													recallTone(session.iu_recall_percent, session.status)
												]
											}
											size={46}
										/>
										<View style={styles.sessionBody}>
											<Text style={[type.bodyStrong, styles.sessionWhen]}>
												{formatSessionDate(session.completed_at)}
											</Text>
											<Text style={[type.small, styles.sessionMeta]}>
												{session.story_title ?? "Cerita"}
											</Text>
										</View>
										<StatusChip
											tone={recallTone(session.iu_recall_percent, session.status)}
											label={recallLabel(session.iu_recall_percent)}
										/>
										<Icon
											name="chevron"
											size={18}
											color={colors.textSecondary}
										/>
									</View>
								</Card>
							</Pressable>
						))}
					</View>
				</FadeIn>

				<FadeIn delay={180}>
					<View style={styles.section}>
						<View style={styles.sectionTitleRow}>
							<Icon name="sparkles" size={20} color={colors.primary} />
							<Text style={[type.h3, styles.sectionTitle]}>
								Ide topik obrolan
							</Text>
						</View>
						{topics.length === 0 ? (
							<Card style={styles.emptyCard}>
								<Text style={[type.small, styles.emptyText]}>
									Lengkapi topik favorit di profil penyintas untuk melihat
									ide obrolan hangat di sini.
								</Text>
							</Card>
						) : (
							<View style={styles.topicsGrid}>
								{topics.map((topic) => (
									<Card key={topic.id} style={styles.topicCard}>
										<View style={styles.topicCardHeader}>
											<IconBadge icon={topic.icon} tone="primary" size={36} />
											<Text style={[type.bodyStrong, styles.topicTitle]}>
												{topic.title}
											</Text>
										</View>
										<View style={styles.promptBubble}>
											<Text style={[type.small, styles.topicPrompt]}>
												“{topic.prompt}”
											</Text>
										</View>
									</Card>
								))}
							</View>
						)}
					</View>
				</FadeIn>

				<FadeIn delay={240}>
					<Card variant="warm" style={styles.reminderCard}>
						<View style={styles.reminderTop}>
							<Mascot expression="menenangkan" size={68} decorative />
							<View style={styles.reminderTextWrap}>
								<Text style={[type.bodyStrong, styles.reminderTitle]}>
									Tips Mendampingi {survivorName}
								</Text>
								<Text style={[type.small, styles.reminderSub]}>
									Bercerita adalah ruang berekspresi santai, bukan ujian ingatan.
								</Text>
							</View>
						</View>
						<View style={styles.pillRow}>
							<View style={styles.tipPill}>
								<Text style={styles.tipEmoji}>🕊️</Text>
								<Text style={[type.small, styles.tipPillText]}>Suasana Tenang</Text>
							</View>
							<View style={styles.tipPill}>
								<Text style={styles.tipEmoji}>☕</Text>
								<Text style={[type.small, styles.tipPillText]}>Santai & Santun</Text>
							</View>
							<View style={styles.tipPill}>
								<Text style={styles.tipEmoji}>❤️</Text>
								<Text style={[type.small, styles.tipPillText]}>Hargai Usaha</Text>
							</View>
						</View>
					</Card>
				</FadeIn>
			</ScrollView>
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
		paddingTop: spacing.md,
		paddingBottom: 128,
	},
	headerRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	headerTextWrap: {
		flex: 1,
	},
	headerIconTile: {
		width: 54,
		height: 54,
		borderRadius: radii.md,
		backgroundColor: colors.primarySoft,
		alignItems: "center",
		justifyContent: "center",
	},
	pageTitle: {
		color: colors.textPrimary,
	},
	pageSub: {
		color: colors.textSecondary,
		marginTop: 4,
	},
	heroCard: {
		marginTop: 18,
	},
	heroTop: {
		flexDirection: "row",
		alignItems: "center",
		gap: 18,
	},
	ringValue: {
		color: colors.primary,
		fontSize: 32,
		lineHeight: 38,
	},
	ringLabel: {
		color: colors.textSecondary,
	},
	heroSide: {
		flex: 1,
	},
	targetBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		alignSelf: "flex-start",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: radii.pill,
		backgroundColor: colors.primarySoft,
		marginBottom: 6,
	},
	targetBadgeText: {
		color: colors.primaryDark,
		fontWeight: "700",
		fontSize: 12,
	},
	heroSideTitle: {
		color: colors.textPrimary,
		fontSize: 17,
	},
	heroSideText: {
		color: colors.textSecondary,
		marginTop: 4,
		lineHeight: 18,
	},
	heroButton: {
		marginTop: 20,
	},
	section: {
		marginTop: spacing.xxl,
	},
	sectionHead: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 14,
	},
	sectionTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginBottom: 12,
	},
	sectionTitle: {
		color: colors.textPrimary,
		marginBottom: 0,
	},
	seeAllBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingVertical: 4,
		paddingHorizontal: 6,
	},
	link: {
		color: colors.primary,
		fontWeight: "600",
	},
	sessionCard: {
		marginBottom: 10,
		paddingVertical: 14,
		paddingHorizontal: 16,
	},
	sessionRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	sessionBody: {
		flex: 1,
	},
	sessionWhen: {
		color: colors.textPrimary,
		fontSize: 15,
	},
	sessionMeta: {
		color: colors.textSecondary,
		marginTop: 2,
	},
	topicsGrid: {
		gap: 12,
	},
	topicCard: {
		padding: 14,
	},
	topicCardHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		marginBottom: 10,
	},
	topicTitle: {
		color: colors.textPrimary,
		fontSize: 16,
	},
	promptBubble: {
		backgroundColor: colors.surfaceWarm,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderRadius: radii.sm,
		borderLeftWidth: 3,
		borderLeftColor: colors.primary,
	},
	topicPrompt: {
		color: colors.textPrimary,
		fontStyle: "italic",
		lineHeight: 20,
	},
	emptyCard: {
		padding: 16,
	},
	emptyText: {
		color: colors.textSecondary,
		textAlign: "center",
	},
	reminderCard: {
		marginTop: spacing.xxl,
		padding: 18,
	},
	reminderTop: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
	},
	reminderTextWrap: {
		flex: 1,
	},
	reminderTitle: {
		color: colors.textPrimary,
		fontSize: 16,
	},
	reminderSub: {
		color: colors.textSecondary,
		marginTop: 3,
		lineHeight: 18,
	},
	pillRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		marginTop: 14,
		paddingTop: 12,
		borderTopWidth: 1,
		borderTopColor: colors.border,
	},
	tipPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radii.pill,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
	},
	tipEmoji: {
		fontSize: 14,
	},
	tipPillText: {
		color: colors.textPrimary,
		fontWeight: "600",
		fontSize: 12,
	},
	loadingRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingVertical: 16,
	},
	pressed: {
		opacity: 0.75,
	},
});

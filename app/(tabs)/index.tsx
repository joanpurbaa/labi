import { router, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "../../components/ui/AppText";
import { Icon } from "../../components/Icon";
import { Icon3D, type Icon3DName } from "../../components/icons/Icon3D";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { FadeIn } from "../../components/ui/FadeIn";
import { PageHeader } from "../../components/ui/PageHeader";
import { Photo } from "../../components/photo/Photo";
import { Mascot } from "../../components/mascot/Mascot";
import { ProgressRing } from "../../components/ui/ProgressRing";
import { TrendChart } from "../../components/ui/TrendChart";
import {
	colors,
	layout,
	radii,
	shadows,
	spacing,
	type,
	type StatusTone,
} from "../../constants/theme";
import { useAuth } from "../../lib/auth";
import { formatName } from "../../lib/formatName";
import { getGreeting } from "../../lib/greeting";
import { mascotForHome } from "../../lib/mascotMood";
import * as api from "../../lib/api";
import { clearActiveSession, getActiveSession } from "../../lib/activeSession";
import { resolveParticipantId } from "../../lib/participant";
import { sessionDestination } from "../../lib/sessionFlow";

const WEEKLY_TARGET = 4;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type WeeklySummary = {
	title: string;
	body: string;
	status: string;
	tone: StatusTone;
};

function buildWeeklySummary(
	survivorName: string,
	sessionCount: number,
	latest: number | null,
	baseline: number | null,
): WeeklySummary {
	if (sessionCount === 0 || latest === null) {
		return {
			title: "Belum ada sesi tercatat",
			body: `Mulai sesi bercerita pertama bersama ${survivorName} untuk melihat perkembangannya di sini.`,
			status: "Ayo mulai sesi pertama",
			tone: "watch",
		};
	}
	if (baseline !== null) {
		const delta = latest - baseline;
		if (delta > 3) {
			return {
				title: "Perubahan positif minggu ini",
				body: `Dibanding awal, ${survivorName} mengingat bagian cerita lebih banyak. Terus dampingi dengan sabar.`,
				status: "Semakin membaik",
				tone: "stable",
			};
		}
		if (delta < -3) {
			return {
				title: "Perlu sedikit perhatian",
				body: `Ingatan ${survivorName} sedikit menurun dibanding awal. Coba sesi saat ia cukup istirahat.`,
				status: "Perlu dicermati",
				tone: "consult",
			};
		}
	}
	return {
		title: "Stabil dan terjaga",
		body: `Percakapan ${survivorName} minggu ini berjalan baik dan ingatannya cenderung stabil.`,
		status: "Cenderung stabil",
		tone: "watch",
	};
}

type QuickAction = {
	key: string;
	label: string;
	threeD: Icon3DName;
	tile: string;
	route: Href;
};

const QUICK_ACTIONS: QuickAction[] = [
	{
		key: "start",
		label: "Mulai sesi",
		threeD: "studio-microphone",
		tile: colors.primarySoft,
		route: "/sesi-pilih",
	},
	{
		key: "history",
		label: "Riwayat",
		threeD: "spiral-calendar",
		tile: colors.orangeSoft,
		route: "/riwayat",
	},
	{
		key: "progress",
		label: "Perkembangan",
		threeD: "bar-chart",
		tile: colors.marigoldSoft,
		route: "/perkembangan",
	},
	{
		key: "guide",
		label: "Panduan",
		threeD: "open-book",
		tile: colors.leafSoft,
		route: "/panduan",
	},
];

function QuickTile({
	action,
	onPress,
}: {
	action: QuickAction;
	onPress: () => void;
}) {
	const reduceMotion = useReducedMotion();
	const press = useSharedValue(0);

	const tileStyle = useAnimatedStyle(() => ({
		transform: [
			{ translateY: -2 * press.value },
			{ rotate: `${3 * press.value}deg` },
		],
	}));

	const pressIn = () => {
		if (!reduceMotion) {
			press.value = withSpring(1, { damping: 12, stiffness: 320 });
		}
	};
	const pressOut = () => {
		if (!reduceMotion) {
			press.value = withSpring(0, { damping: 12, stiffness: 320 });
		}
	};

	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={action.label}
			onPress={onPress}
			onPressIn={pressIn}
			onPressOut={pressOut}
			style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}
		>
			<Animated.View
				style={[
					styles.quickTile,
					{ backgroundColor: action.tile },
					tileStyle,
				]}
			>
				<Icon3D name={action.threeD} size={56} />
			</Animated.View>
			<AppText
				style={[styles.quickLabel]}
				numberOfLines={1}
				adjustsFontSizeToFit
				minimumFontScale={0.85}
			>
				{action.label}
			</AppText>
		</Pressable>
	);
}

export default function HomeScreen() {
	const { user, token, survivorProfile } = useAuth();
	const [pendingSession, setPendingSession] = useState<{ sessionId: number; storyId: number } | null>(null);
	const [weeklyDone, setWeeklyDone] = useState(0);
	const [summary, setSummary] = useState<WeeklySummary>(() =>
		buildWeeklySummary("orang yang kamu dampingi", 0, null, null),
	);
	const [trendValues, setTrendValues] = useState<number[]>([]);
	const [chartWidth, setChartWidth] = useState(0);
	const didResume = useRef(false);

	useEffect(() => {
		let active = true;
		if (!token || !user) {
			return;
		}
		(async () => {
			try {
				const participantId = await resolveParticipantId(token, user.id);
				const sessions = await api.listSessions(
					token,
					participantId === null
						? { page: 1, page_size: 50 }
						: { participant_id: participantId, page: 1, page_size: 50 },
				);
				const completed = sessions.data.filter(
					(session) => session.status === "completed" && session.completed_at,
				);
				const weekStart = Date.now() - WEEK_MS;
				const weekly = completed.filter((session) => {
					const time = new Date(session.completed_at as string).getTime();
					return Number.isFinite(time) && time >= weekStart;
				});
				let latest: number | null = null;
				let baseline: number | null = null;
				let count = completed.length;
				let values: number[] = [];
				if (participantId !== null) {
					const trend = await api
						.getParticipantTrend(token, participantId)
						.catch(() => null);
					if (trend) {
						count = trend.session_count;
						latest = trend.latest?.iu_recall_percent ?? null;
						baseline = trend.baseline?.iu_recall_percent ?? null;
						values = (trend.series ?? []).map(
							(point) => point.iu_recall_percent ?? 0,
						);
					}
				}
				if (active) {
					setWeeklyDone(weekly.length);
					setTrendValues(values);
					setSummary(
						buildWeeklySummary(
							formatName(survivorProfile?.survivorNickname ?? "orang yang kamu dampingi"),
							count,
							latest,
							baseline,
						),
					);
				}
			} catch {
				// Ringkasan beranda gagal dimuat — biarkan tampilan default.
			}
		})();
		return () => {
			active = false;
		};
	}, [token, user, survivorProfile?.survivorNickname]);

	useEffect(() => {
		let active = true;
		const checkActiveSession = async (allowNavigation: boolean) => {
			if (!token || !user) return;
			const local = await getActiveSession(user.id);
			if (!local) return;
			try {
				const session = await api.getSession(token, local.sessionId);
				if (!active) return;
				if (session.status === "completed") {
					await clearActiveSession(user.id);
					setPendingSession(null);
					if (allowNavigation && !didResume.current) {
						didResume.current = true;
						router.replace({ pathname: "/sesi-hasil", params: { sessionId: String(session.id) } });
					}
					return;
				}
				const next = { sessionId: session.id, storyId: session.story_id };
				setPendingSession(next);
				if (allowNavigation && !didResume.current) {
					didResume.current = true;
					const destination = sessionDestination(session.status);
					router.replace({ pathname: `/${destination}`, params: { sessionId: String(session.id), storyId: String(session.story_id) } });
				}
			} catch (err) {
				if (err instanceof api.ApiError && err.status === 404) {
					await clearActiveSession(user.id);
					if (active) setPendingSession(null);
				}
			}
		};
		void checkActiveSession(true);
		const subscription = AppState.addEventListener("change", (state) => {
			if (state === "active") void checkActiveSession(false);
		});
		return () => {
			active = false;
			subscription.remove();
		};
	}, [token, user]);

	const survivorName = formatName(
		survivorProfile?.survivorNickname ?? "orang yang kamu dampingi",
	);
	const companionName = formatName(user?.name ?? "Pendamping");
	const homeMascot = mascotForHome(summary.tone);
	const remaining = Math.max(WEEKLY_TARGET - weeklyDone, 0);

	const handleQuickAction = (action: QuickAction) => {
		router.push(action.route);
	};

	return (
		<SafeAreaView style={styles.safe} edges={["top"]}>
			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
			>
				<FadeIn>
					<PageHeader
						avatarName={companionName}
						greeting={getGreeting()}
						name={companionName}
						onPressNotification={() => router.push("/notifikasi")}
					/>
				</FadeIn>

				{pendingSession ? (
					<FadeIn delay={30}>
						<Button
							label="Lanjutkan sesi yang tersimpan"
							fullWidth
							onPress={() => void (async () => {
								if (!token || !user) return;
								try {
									const session = await api.getSession(token, pendingSession.sessionId);
									if (session.status === "completed") {
										await clearActiveSession(user.id);
										router.push({ pathname: "/sesi-hasil", params: { sessionId: String(session.id) } });
										return;
									}
									const destination = sessionDestination(session.status);
									router.push({ pathname: `/${destination}`, params: { sessionId: String(session.id), storyId: String(session.story_id) } });
								} catch {
									setPendingSession(null);
								}
							})()}
						/>
					</FadeIn>
				) : null}

				<FadeIn delay={60}>
					<Card variant="hero" style={styles.heroCard}>
						<View
							pointerEvents="none"
							accessibilityElementsHidden
							importantForAccessibility="no-hide-descendants"
							style={styles.heroSparkles}
						>
							<Icon3D name="sparkles" size={40} />
						</View>
						<View style={styles.heroMascot}>
							<Mascot expression={homeMascot} size={88} />
						</View>
						<Text style={[type.h2, styles.heroTitle]}>
							{survivorName} hari ini
						</Text>
						<Text style={[type.body, styles.heroDescription]}>
							Sempatkan bercerita bersama, lalu catat sebentar bagaimana
							keadaannya.
						</Text>

						<View style={styles.ringRow}>
							<ProgressRing
								progress={Math.min(weeklyDone / WEEKLY_TARGET, 1)}
								size={124}
							>
								<Text style={[type.h1, styles.ringValue]}>
									{weeklyDone}
								</Text>
								<Text style={[type.small, styles.ringLabel]}>
									dari {WEEKLY_TARGET} sesi
								</Text>
							</ProgressRing>
							<View style={styles.ringSide}>
								<Text style={[type.bodyStrong, styles.ringSideTitle]}>
									Sesi minggu ini
								</Text>
								<Text style={[type.body, styles.ringSideText]}>
									{remaining === 0
										? "Target minggu ini tercapai. Pertahankan!"
										: weeklyDone === 0
											? "Belum ada sesi minggu ini. Mulai saat ia siap."
											: `${weeklyDone} dari ${WEEKLY_TARGET} sesi selesai. ${remaining} sesi lagi untuk mencapai target.`}
								</Text>
							</View>
						</View>

						<Button
							label={`Mulai sesi bersama ${survivorName}`}
							onPress={() => router.push("/sesi-pilih")}
							fullWidth
							style={styles.heroButton}
						/>
					</Card>
				</FadeIn>

				<FadeIn delay={120}>
					<View style={styles.section}>
						<Text style={[type.h3, styles.sectionTitle]}>Akses cepat</Text>
						<View style={styles.quickGrid}>
							{QUICK_ACTIONS.map((action) => (
								<QuickTile
									key={action.key}
									action={action}
									onPress={() => handleQuickAction(action)}
								/>
							))}
						</View>
					</View>
				</FadeIn>

				<FadeIn delay={180}>
					<View style={styles.section}>
						<Text style={[type.h3, styles.sectionTitle]}>
							Ringkasan minggu ini
						</Text>
						<Card>
							<View style={styles.summaryBody}>
								<Text style={[type.bodyStrong, styles.summaryTitle]}>
									{summary.title}
								</Text>
								<Text style={[type.body, styles.summaryText]}>
									{summary.body}
								</Text>
								<View style={styles.summaryStat}>
									<Icon name="sparkles" size={14} color={colors.primary} />
									<Text style={[type.small, styles.summaryStatText]}>
										{summary.status}
									</Text>
								</View>
								{trendValues.length >= 2 ? (
									<View
										style={styles.summaryChart}
										onLayout={(event) =>
											setChartWidth(event.nativeEvent.layout.width)
										}
									>
										{chartWidth > 0 ? (
											<TrendChart
												width={chartWidth}
												values={trendValues}
												height={140}
											/>
										) : null}
									</View>
								) : null}
							</View>
						</Card>
					</View>
				</FadeIn>

				<FadeIn delay={240}>
					<View style={styles.section}>
						<Text style={[type.h3, styles.sectionTitle]}>
							Persiapan konsultasi
						</Text>
						<Photo
							photo="lansia10"
							radius="lg"
							height={150}
							label
							style={styles.prepPhoto}
						/>
						<Card style={styles.doctorCard}>
							<View style={styles.doctorRow}>
								<View
									style={[
										styles.doctorTile,
										{ backgroundColor: colors.primarySoft },
									]}
								>
									<Icon3D name="memo" size={44} />
								</View>
								<View style={styles.doctorBody}>
									<Text style={[type.bodyStrong, styles.doctorTitle]}>
										Pertanyaan untuk dokter
									</Text>
									<Text style={[type.body, styles.doctorText]}>
										Kumpulkan hal yang ingin kamu tanyakan, agar tidak
										terlupa saat bertemu.
									</Text>
								</View>
							</View>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel="Lihat daftar pertanyaan"
								onPress={() => router.push("/pertanyaan-dokter")}
								style={({ pressed }) => [
									styles.linkRow,
									pressed && styles.pressed,
								]}
							>
								<Text style={[type.bodyStrong, styles.link]}>
									Lihat daftar pertanyaan
								</Text>
								<Icon name="chevron" size={16} color={colors.primary} />
							</Pressable>
						</Card>

						<Card style={styles.doctorCard}>
							<View style={styles.doctorRow}>
								<View
									style={[
										styles.doctorTile,
										{ backgroundColor: colors.leafSoft },
									]}
								>
									<Icon3D name="clipboard" size={44} />
								</View>
								<View style={styles.doctorBody}>
									<Text style={[type.bodyStrong, styles.doctorTitle]}>
										Laporan untuk dokter
									</Text>
									<Text style={[type.body, styles.doctorText]}>
										Ringkasan perjalanan bicara {survivorName} yang bisa dibawa
										saat berkonsultasi.
									</Text>
								</View>
							</View>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel="Lihat laporan"
								onPress={() => router.push("/laporan-dokter")}
								style={({ pressed }) => [
									styles.linkRow,
									pressed && styles.pressed,
								]}
							>
								<Text style={[type.bodyStrong, styles.link]}>
									Lihat laporan
								</Text>
								<Icon name="chevron" size={16} color={colors.primary} />
							</Pressable>
						</Card>
					</View>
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
		paddingTop: 8,
		paddingBottom: 128,
	},
	heroCard: {
		marginTop: 20,
	},
	heroSparkles: {
		position: "absolute",
		top: 14,
		right: 16,
	},
	heroMascot: {
		alignSelf: "center",
		marginBottom: 4,
	},
	heroTitle: {
		color: colors.textPrimary,
		textAlign: "center",
	},
	heroDescription: {
		color: colors.textSecondary,
		textAlign: "center",
		marginTop: 6,
	},
	ringRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 18,
		marginTop: 20,
	},
	ringValue: {
		color: colors.primary,
	},
	ringLabel: {
		color: colors.textSecondary,
	},
	ringSide: {
		flex: 1,
	},
	ringSideTitle: {
		color: colors.textPrimary,
	},
	ringSideText: {
		color: colors.textSecondary,
		marginTop: 4,
	},
	heroButton: {
		marginTop: 20,
	},
	section: {
		marginTop: spacing.xxl,
	},
	sectionTitle: {
		color: colors.textPrimary,
		marginBottom: 14,
	},
	quickGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		justifyContent: "center",
		gap: 14,
	},
	quickItem: {
		width: "47%",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		minHeight: 96,
	},
	quickTile: {
		width: 84,
		height: 84,
		borderRadius: 32,
		borderWidth: 1,
		borderColor: colors.border,
		alignItems: "center",
		justifyContent: "center",
		...shadows.card,
	},
	quickLabel: {
		color: colors.textPrimary,
		textAlign: "center",
	},
	pressed: {
		opacity: 0.65,
	},
	summaryBody: {
		alignSelf: "stretch",
	},
	summaryTitle: {
		color: colors.textPrimary,
	},
	summaryText: {
		color: colors.textSecondary,
		marginTop: 6,
	},
	summaryStat: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 6,
		marginTop: 12,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: radii.pill,
		backgroundColor: colors.primarySoft,
		borderWidth: 1,
		borderColor: colors.border,
	},
	summaryStatText: {
		color: colors.primary,
		fontWeight: "600",
	},
	summaryChart: {
		marginTop: 14,
	},
	doctorCard: {
		marginBottom: 12,
	},
	prepPhoto: {
		marginBottom: 16,
	},
	doctorRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 14,
	},
	doctorTile: {
		width: 60,
		height: 60,
		borderRadius: 30,
		borderWidth: 1,
		borderColor: colors.border,
		alignItems: "center",
		justifyContent: "center",
	},
	doctorBody: {
		flex: 1,
	},
	doctorTitle: {
		color: colors.textPrimary,
	},
	doctorText: {
		color: colors.textSecondary,
		marginTop: 4,
	},
	linkRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		marginTop: 14,
		minHeight: 24,
		alignSelf: "flex-start",
	},
	link: {
		color: colors.primary,
	},
});

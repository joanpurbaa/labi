import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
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
import { Mascot } from "../components/mascot/Mascot";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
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
import type { StoryListItem } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatName } from "../lib/formatName";
import { tapHaptic } from "../lib/haptics";
import { ensureParticipant } from "../lib/participant";
import { clearActiveSession, getActiveSession, setActiveSession } from "../lib/activeSession";
import { sessionDestination } from "../lib/sessionFlow";

export default function SesiPilihScreen() {
	const router = useRouter();
	const { token, user, survivorProfile } = useAuth();

	const [stories, setStories] = useState<StoryListItem[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [startingId, setStartingId] = useState<number | null>(null);
	const startingRef = useRef(false);

	const survivorName = formatName(
		survivorProfile?.survivorNickname ?? "penyintas",
	);

	useEffect(() => {
		let active = true;
		if (!token) {
			return;
		}
		(async () => {
			try {
				const loaded = await api.listStories(token);
				if (active) {
					setStories(loaded);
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

	const start = async (story: StoryListItem) => {
		if (!token || !user || startingRef.current) {
			return;
		}
		startingRef.current = true;
		tapHaptic();
		setError(null);
		setStartingId(story.id);
		try {
			const resumable = await resumeIfActive(user.id);
			if (resumable) {
				return;
			}
			const participantId = await ensureParticipant(
				token,
				user.id,
				survivorProfile?.survivorNickname ?? user.name,
				survivorProfile?.primaryLanguage ?? "id",
			);
			const session = await api.createSession(token, {
				participant_id: participantId,
				story_id: story.id,
			});
			await setActiveSession(user.id, {
				sessionId: session.id,
				storyId: story.id,
			});
			router.replace({
				pathname: "/sesi-bercerita",
				params: { sessionId: String(session.id), storyId: String(story.id) },
			});
		} catch (err) {
			setError(api.errorMessage(err));
		} finally {
			startingRef.current = false;
			setStartingId(null);
		}
	};

	const resumeIfActive = async (userId: number): Promise<boolean> => {
		if (!token) {
			return false;
		}
		const existing = await getActiveSession(userId);
		if (!existing) return false;
		const session = await api.getSession(token, existing.sessionId).catch((err) => {
			if (err instanceof api.ApiError && err.status === 404) return null;
			throw err;
		});
		if (!session) {
			await clearActiveSession(userId);
			return false;
		}
		const destination = sessionDestination(session.status);
		if (destination === "sesi-pilih") {
			await clearActiveSession(userId);
			return false;
		}
		if (destination === "sesi-hasil") {
			await clearActiveSession(userId);
			router.replace({
				pathname: "/sesi-hasil",
				params: { sessionId: String(existing.sessionId) },
			});
			return true;
		}
		if (destination === "sesi-bercerita") {
			router.replace({
				pathname: "/sesi-bercerita",
				params: {
					sessionId: String(existing.sessionId),
					storyId: String(existing.storyId),
				},
			});
			return true;
		}
		router.replace({
			pathname: "/sesi-proses",
			params: {
				sessionId: String(existing.sessionId),
				storyId: String(existing.storyId),
			},
		});
		return true;
	};

	const loading = stories === null && error === null;

	return (
		<SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
			<AppHeader title="Pilih cerita" onBack={() => router.back()} />

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
			>
				<FadeIn>
					<Card variant="warm" style={styles.heroCard}>
						<View style={styles.heroRow}>
							<Mascot expression="menyambut" size={80} decorative />
							<View style={styles.heroText}>
								<Text style={[type.bodyStrong, styles.heroTitle]}>
									Waktunya Mendengarkan Cerita
								</Text>
								<Text style={[type.body, styles.intro]}>
									Pilih satu cerita untuk dibacakan kepada {survivorName}, lalu minta ia menceritakannya kembali.
								</Text>
							</View>
						</View>
						<View style={styles.tipRow}>
							<Icon name="sparkles" size={16} color={colors.primary} />
							<Text style={[type.small, styles.tipText]}>
								Bacakan dengan tempo santai & intonasi ramah (~2 menit).
							</Text>
						</View>
					</Card>
				</FadeIn>

				<View style={styles.sectionHeader}>
					<Text style={[type.h3, styles.sectionTitle]}>Daftar Cerita</Text>
					<Text style={[type.small, styles.sectionCount]}>
						{stories ? `${stories.length} cerita tersedia` : ""}
					</Text>
				</View>

				{error ? (
					<View style={styles.error}>
						<Icon name="info" size={18} color={colors.danger} />
						<Text style={[type.body, styles.errorText]}>{error}</Text>
					</View>
				) : null}

				{loading ? (
					<View style={styles.loading}>
						<ActivityIndicator color={colors.primary} />
						<Text style={[type.body, styles.loadingText]}>
							Menyiapkan cerita…
						</Text>
					</View>
				) : null}

				{stories && stories.length === 0 ? (
					<EmptyState
						title="Belum ada cerita"
						description="Belum ada cerita yang bisa dipakai. Coba lagi nanti."
					/>
				) : null}

				{stories
					? stories.map((story) => (
							<FadeIn key={story.id}>
								<Pressable
									accessibilityRole="button"
									accessibilityLabel={`Mulai cerita ${story.title}`}
									disabled={startingId !== null}
									onPress={() => start(story)}
									style={({ pressed }) => [
										styles.storyPressable,
										pressed && styles.pressed,
										startingId !== null &&
											startingId !== story.id &&
											styles.dim,
									]}
								>
									<Card style={styles.storyCard}>
										<View style={styles.storyRow}>
											<IconBadge icon="book" tone="primary" size={46} />
											<View style={styles.storyText}>
												<Text style={[type.bodyStrong, styles.storyTitle]}>
													{story.title}
												</Text>
												<View style={styles.metaRow}>
													<StatusChip
														tone="stable"
														label={
															typeof story.version === "number"
																? `Versi ${story.version}`
																: "Siap dibaca"
														}
													/>
													<Text style={[type.small, styles.durationText]}>
														~2–3 menit
													</Text>
												</View>
											</View>
											{startingId === story.id ? (
												<ActivityIndicator color={colors.primary} />
											) : (
												<View style={styles.actionCircle}>
													<Icon
														name="chevron"
														size={18}
														color={colors.primary}
													/>
												</View>
											)}
										</View>
									</Card>
								</Pressable>
							</FadeIn>
						))
					: null}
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
		paddingBottom: spacing.xxxl,
	},
	heroCard: {
		marginTop: 8,
		marginBottom: spacing.xl,
		padding: 16,
	},
	heroRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
	},
	heroText: {
		flex: 1,
	},
	heroTitle: {
		color: colors.textPrimary,
		fontSize: 16,
	},
	intro: {
		color: colors.textSecondary,
		marginTop: 4,
		lineHeight: 20,
	},
	tipRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginTop: 12,
		paddingTop: 10,
		borderTopWidth: 1,
		borderTopColor: colors.border,
	},
	tipText: {
		color: colors.textSecondary,
		flex: 1,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
	},
	sectionTitle: {
		color: colors.textPrimary,
	},
	sectionCount: {
		color: colors.textSecondary,
	},
	storyPressable: {
		marginBottom: 12,
	},
	storyCard: {
		padding: 16,
	},
	storyRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
	},
	storyText: {
		flex: 1,
	},
	storyTitle: {
		color: colors.textPrimary,
		fontSize: 16,
	},
	metaRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginTop: 6,
	},
	durationText: {
		color: colors.textSecondary,
	},
	actionCircle: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.primarySoft,
		alignItems: "center",
		justifyContent: "center",
	},
	dim: {
		opacity: 0.5,
	},
	pressed: {
		opacity: 0.8,
		transform: [{ scale: 0.98 }],
	},
	loading: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingVertical: spacing.xl,
	},
	loadingText: {
		color: colors.textSecondary,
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
});

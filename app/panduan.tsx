import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../components/Icon";
import { AppHeader } from "../components/ui/AppHeader";
import { Photo } from "../components/photo/Photo";
import type { PhotoKey } from "../components/photo/photoRegistry";
import { Mascot } from "../components/mascot/Mascot";
import { Card } from "../components/ui/Card";
import { FadeIn } from "../components/ui/FadeIn";
import { StatusChip } from "../components/ui/StatusChip";
import {
	colors,
	layout,
	spacing,
	type,
} from "../constants/theme";

type Article = {
	id: string;
	title: string;
	body: string;
	photo?: PhotoKey;
	companionOnly?: boolean;
};

const ARTICLES: Article[] = [
	{
		id: "conversation",
		title: "Memulai percakapan nyaman",
		body: "Pilih waktu yang tenang dan mulai dari hal kecil yang akrab, agar obrolan terasa ringan.",
		photo: "lansia3",
	},
	{
		id: "topics",
		title: "Kegiatan yang enak diobrolkan",
		body: "Angkat kegiatan sehari-hari atau hobi sederhana agar percakapan mengalir sendiri.",
		photo: "lansia5",
	},
	{
		id: "doctor",
		title: "Menemani saat ke dokter",
		body: "Catat pertanyaan dan perubahan yang terlihat, agar tidak terlewat saat bertemu.",
		photo: "lansia10",
	},
	{
		id: "walking",
		title: "Mendampingi saat berjalan",
		body: "Berjalan pelan bersama menjaga keseimbangan dan membuat percakapan terasa ringan.",
	},
	{
		id: "anxious",
		title: "Saat lansia tampak cemas",
		body: "Dampingi dengan tenang, dengar tanpa menghakimi, dan beri waktu sebelum bertanya lagi.",
		photo: "lansia4",
		companionOnly: true,
	},
];

const HOBBY_TILES: { photo: PhotoKey; label: string }[] = [
	{ photo: "lansia3", label: "Bermain catur" },
	{ photo: "lansia5", label: "Main rubik" },
];

export default function PanduanScreen() {
	const router = useRouter();

	return (
		<SafeAreaView style={styles.safe} edges={["top"]}>
			<AppHeader title="Panduan" onBack={() => router.back()} />

			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}
			>
				<FadeIn>
					<Card variant="hero" style={styles.heroCard}>
						<View style={styles.heroRow}>
							<Mascot
								expression="menenangkan"
								size={80}
								decorative
								style={styles.heroMascot}
							/>
							<View style={styles.heroText}>
								<Text style={[type.bodyStrong, styles.heroTitle]}>
									Panduan Kasih Pendamping
								</Text>
								<Text style={[type.body, styles.heroSub]}>
									Cara sederhana menemani percakapan sehari-hari bersama lansia dengan santai, sabar, dan penuh kehangatan.
								</Text>
							</View>
						</View>
					</Card>
				</FadeIn>

				<View style={styles.sectionHeader}>
					<Icon name="book" size={18} color={colors.primary} />
					<Text style={[type.h3, styles.sectionTitle]}>Tips Percakapan</Text>
				</View>

				{ARTICLES.map((article, index) => (
					<FadeIn key={article.id} delay={index * 50}>
						<Card style={styles.articleCard}>
							<View style={styles.articleRow}>
								{article.photo ? (
									<View style={styles.thumb}>
										<Photo photo={article.photo} radius="sm" height={88} />
									</View>
								) : (
									<View style={styles.thumbPlaceholder}>
										<Icon name="book" size={28} color={colors.primary} />
									</View>
								)}
								<View style={styles.articleBody}>
									{article.companionOnly ? (
										<View style={styles.companionBadge}>
											<StatusChip tone="watch" label="Khusus Pendamping" />
										</View>
									) : null}
									<Text style={[type.bodyStrong, styles.articleTitle]}>
										{article.title}
									</Text>
									<Text style={[type.body, styles.articleText]}>
										{article.body}
									</Text>
								</View>
							</View>
						</Card>
					</FadeIn>
				))}

				<View style={styles.section}>
					<View style={styles.sectionHeader}>
						<Icon name="sparkles" size={18} color={colors.primary} />
						<Text style={[type.h3, styles.sectionTitle]}>
							Ide kegiatan untuk diobrolkan
						</Text>
					</View>
					<View style={styles.hobbyRow}>
						{HOBBY_TILES.map((tile) => (
							<Card key={tile.label} style={styles.hobbyCard}>
								<View style={styles.hobbyThumb}>
									<Photo photo={tile.photo} radius="sm" height={80} label />
								</View>
								<Text style={[type.bodyStrong, styles.hobbyLabel]}>
									{tile.label}
								</Text>
							</Card>
						))}
					</View>
				</View>

				<Card variant="warm" style={styles.reminderCard}>
					<View style={styles.reminderRow}>
						<Icon name="heart" size={20} color={colors.primary} />
						<Text style={[type.body, styles.reminderText]}>
							Panduan ini membantu membangun kebersamaan yang hangat. Untuk anjuran medis dan penanganan khusus, selalu konsultasikan dengan dokter atau terapis wicara.
						</Text>
					</View>
				</Card>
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
		paddingTop: spacing.xs,
		paddingBottom: spacing.xxxl,
	},
	heroCard: {
		padding: 16,
		marginBottom: spacing.xl,
	},
	heroRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
	},
	heroMascot: {
		alignSelf: "center",
	},
	heroText: {
		flex: 1,
	},
	heroTitle: {
		color: colors.textPrimary,
		fontSize: 17,
	},
	heroSub: {
		color: colors.textSecondary,
		marginTop: 4,
		lineHeight: 20,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginBottom: 12,
	},
	sectionTitle: {
		color: colors.textPrimary,
	},
	articleCard: {
		marginBottom: 12,
		padding: 14,
	},
	articleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
	},
	thumb: {
		width: 88,
		flexShrink: 0,
	},
	thumbPlaceholder: {
		width: 88,
		height: 88,
		borderRadius: 16,
		backgroundColor: colors.primarySoft,
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	articleBody: {
		flex: 1,
	},
	companionBadge: {
		marginBottom: 4,
		alignSelf: "flex-start",
	},
	articleTitle: {
		color: colors.textPrimary,
		fontSize: 16,
	},
	articleText: {
		color: colors.textSecondary,
		marginTop: 4,
		lineHeight: 20,
	},
	section: {
		marginTop: spacing.xl,
	},
	hobbyRow: {
		flexDirection: "row",
		gap: 12,
	},
	hobbyCard: {
		flex: 1,
		padding: 12,
		alignItems: "center",
	},
	hobbyThumb: {
		width: "100%",
		alignSelf: "center",
	},
	hobbyLabel: {
		color: colors.textPrimary,
		marginTop: 8,
		textAlign: "center",
	},
	reminderCard: {
		marginTop: spacing.xl,
		padding: 16,
	},
	reminderRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	reminderText: {
		color: colors.textSecondary,
		flex: 1,
		lineHeight: 20,
	},
	pressed: {
		opacity: 0.7,
	},
});

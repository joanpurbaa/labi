import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, type IconName } from "../components/Icon";
import { Icon3D, type Icon3DName } from "../components/icons/Icon3D";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ChoiceGroup } from "../components/ChoiceGroup";
import { FadeIn } from "../components/ui/FadeIn";
import {
	colors,
	layout,
	radii,
	shadows,
	spacing,
	type,
} from "../constants/theme";
import { useAuth } from "../lib/auth";
import { formatName } from "../lib/formatName";
import { tapHaptic } from "../lib/haptics";

type Question = {
	key: string;
	prompt: string;
	helper: string;
	icon: IconName;
	threeD: Icon3DName;
	stepTitle: string;
	options: { value: string; label: string }[];
};

const QUESTIONS: Question[] = [
	{
		key: "mood",
		prompt: "Bagaimana suasana hati hari ini?",
		helper: "Pilih yang paling mendekati, boleh dilewati.",
		icon: "smile",
		threeD: "sun",
		stepTitle: "Suasana Hati",
		options: [
			{ value: "tenang", label: "Tenang" },
			{ value: "senang", label: "Senang" },
			{ value: "cemas", label: "Cemas" },
			{ value: "sedih", label: "Sedih" },
			{ value: "lelah", label: "Lelah" },
		],
	},
	{
		key: "sleep",
		prompt: "Bagaimana tidurnya semalam?",
		helper: "Ini membantu melihat konteks, bukan untuk menilai.",
		icon: "moon",
		threeD: "crescent-moon",
		stepTitle: "Kualitas Tidur",
		options: [
			{ value: "nyenyak", label: "Nyenyak" },
			{ value: "cukup", label: "Cukup" },
			{ value: "kurang", label: "Kurang" },
			{ value: "sulit", label: "Sulit tidur" },
		],
	},
	{
		key: "activity",
		prompt: "Ada kegiatan lain hari ini?",
		helper: "Pilih satu atau lebih, atau lewati saja.",
		icon: "calendar",
		threeD: "spiral-calendar",
		stepTitle: "Aktivitas Harian",
		options: [
			{ value: "jalan", label: "Jalan pagi" },
			{ value: "keluarga", label: "Berkumpul keluarga" },
			{ value: "kebun", label: "Berkebun" },
			{ value: "menonton", label: "Menonton" },
			{ value: "tidak", label: "Tidak ada" },
		],
	},
];

export default function SesiKonteksScreen() {
	const router = useRouter();
	const { survivorProfile } = useAuth();
	const survivorName = formatName(survivorProfile?.survivorNickname ?? "penyintas");

	const [step, setStep] = useState(0);
	const [answers, setAnswers] = useState<Record<string, string>>({});

	const question = QUESTIONS[step];
	const isLast = step === QUESTIONS.length - 1;
	const selected = answers[question.key];

	const setAnswer = (value: string | undefined) => {
		setAnswers((current) => {
			const next = { ...current };
			if (value === undefined) {
				delete next[question.key];
			} else {
				next[question.key] = value;
			}
			return next;
		});
	};

	const advance = () => {
		tapHaptic();
		if (isLast) {
			router.replace("/");
			return;
		}
		setStep(step + 1);
	};

	const skip = () => {
		setAnswer(undefined);
		advance();
	};

	return (
		<SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
			<View style={styles.header}>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Kembali"
					onPress={() => (step > 0 ? setStep(step - 1) : router.back())}
					style={({ pressed }) => [styles.close, pressed && styles.pressed]}
				>
					<Icon name="chevron" size={22} color={colors.textPrimary} />
				</Pressable>
				<View style={styles.progressContainer}>
					<View style={styles.stepTrack}>
						<View
							style={[
								styles.stepFill,
								{ width: `${((step + 1) / QUESTIONS.length) * 100}%` },
							]}
						/>
					</View>
					<Text style={[type.small, styles.stepLabel]}>
						Langkah {step + 1} dari {QUESTIONS.length} · {question.stepTitle}
					</Text>
				</View>
			</View>

			<FadeIn key={step} style={styles.content}>
				<Card variant="warm" style={styles.questionCard}>
					<View style={styles.topIconRow}>
						<View style={styles.threeDWrap}>
							<Icon3D name={question.threeD} size={54} />
						</View>
						<View style={styles.categoryPill}>
							<Icon name={question.icon} size={14} color={colors.primary} />
							<Text style={[type.small, styles.categoryText]}>{question.stepTitle}</Text>
						</View>
					</View>

					<Text style={[type.h2, styles.prompt]}>{question.prompt}</Text>
					<Text style={[type.body, styles.helper]}>{question.helper}</Text>
				</Card>

				<View style={styles.optionsCard}>
					<Text style={[type.label, styles.optionsLabel]}>Pilih yang paling sesuai:</Text>
					<ChoiceGroup
						options={question.options}
						selected={selected ? [selected] : []}
						onChange={(values) => setAnswer(values[0])}
					/>
				</View>

				<View style={styles.noteRow}>
					<Icon name="heart" size={16} color={colors.textSecondary} />
					<Text style={[type.small, styles.noteText]}>
						Catatan ini membantu memahami rutinitas {survivorName}, bukan ujian atau penilaian.
					</Text>
				</View>
			</FadeIn>

			<View style={styles.footer}>
				<Button label={isLast ? "Simpan Catatan" : "Lanjut"} size="large" fullWidth onPress={advance} />
				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Lewati pertanyaan ini"
					onPress={skip}
					style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
				>
					<Text style={[type.bodyStrong, styles.skipText]}>Lewati</Text>
				</Pressable>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: {
		flex: 1,
		backgroundColor: colors.background,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		paddingHorizontal: layout.screenPadding,
		paddingTop: spacing.sm,
		paddingBottom: spacing.sm,
	},
	progressContainer: {
		flex: 1,
		gap: 6,
	},
	stepTrack: {
		height: 6,
		borderRadius: 3,
		backgroundColor: colors.border,
		overflow: "hidden",
	},
	stepFill: {
		height: "100%",
		borderRadius: 3,
		backgroundColor: colors.primary,
	},
	close: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		alignItems: "center",
		justifyContent: "center",
		transform: [{ scaleX: -1 }],
	},
	stepLabel: {
		color: colors.textSecondary,
		fontWeight: "600",
		fontSize: 12,
	},
	content: {
		flex: 1,
		paddingHorizontal: layout.screenPadding,
		paddingTop: spacing.lg,
	},
	questionCard: {
		padding: 18,
		marginBottom: 16,
	},
	topIconRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
	},
	threeDWrap: {
		width: 60,
		height: 60,
		borderRadius: radii.md,
		backgroundColor: colors.surface,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderColor: colors.border,
	},
	categoryPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: radii.pill,
		backgroundColor: colors.primarySoft,
	},
	categoryText: {
		color: colors.primaryDark,
		fontWeight: "700",
		fontSize: 12,
	},
	prompt: {
		color: colors.textPrimary,
		fontSize: 22,
		lineHeight: 28,
	},
	helper: {
		color: colors.textSecondary,
		marginTop: 6,
		lineHeight: 20,
	},
	optionsCard: {
		backgroundColor: colors.surface,
		borderRadius: radii.card,
		borderWidth: 1,
		borderColor: colors.border,
		padding: 18,
		...shadows.card,
	},
	optionsLabel: {
		color: colors.textSecondary,
		marginBottom: 12,
	},
	noteRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginTop: 18,
		paddingHorizontal: 6,
	},
	noteText: {
		color: colors.textSecondary,
		flexShrink: 1,
		lineHeight: 18,
	},
	footer: {
		paddingHorizontal: layout.screenPadding,
		paddingTop: spacing.md,
		paddingBottom: spacing.md,
		gap: 8,
	},
	skip: {
		minHeight: 46,
		alignItems: "center",
		justifyContent: "center",
	},
	skipText: {
		color: colors.textSecondary,
	},
	pressed: {
		opacity: 0.75,
	},
});

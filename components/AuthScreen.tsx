import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, gradients, layout, radii, shadows, spacing, type } from "../constants/theme";
import { Mascot } from "./mascot/Mascot";
import { Icon } from "./Icon";
import { FadeIn } from "./ui/FadeIn";

type AuthScreenProps = {
	title: string;
	subtitle: string;
	children: ReactNode;
};

function AuthContent({ title, subtitle, children }: AuthScreenProps) {
	return (
		<FadeIn>
			<View style={styles.topBrand}>
				<View style={styles.brandIconWrap}>
					<Icon name="brand" size={26} color={colors.primary} />
				</View>
				<Text style={[type.h3, styles.brandName]}>LABI</Text>
			</View>

			<View style={styles.mascotWrap}>
				<Mascot expression="menyambut" size={130} decorative style={styles.mascot} />
			</View>

			<View style={styles.cardContainer}>
				<Text style={[type.h1, styles.title]}>{title}</Text>
				<Text style={[type.body, styles.subtitle]}>{subtitle}</Text>
				<View style={styles.form}>{children}</View>
			</View>
		</FadeIn>
	);
}

export function AuthScreen(props: AuthScreenProps) {
	return (
		<SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
			<LinearGradient
				colors={gradients.warm}
				start={{ x: 0, y: 0 }}
				end={{ x: 0.6, y: 1 }}
				style={StyleSheet.absoluteFill}
			/>
			{Platform.OS === "android" ? (
				<ScrollView
					contentContainerStyle={styles.content}
					keyboardShouldPersistTaps="always"
					showsVerticalScrollIndicator={false}
				>
					<AuthContent {...props} />
				</ScrollView>
			) : (
				<KeyboardAvoidingView style={styles.flex} behavior="padding">
					<ScrollView
						contentContainerStyle={styles.content}
						keyboardShouldPersistTaps="always"
						showsVerticalScrollIndicator={false}
					>
						<AuthContent {...props} />
					</ScrollView>
				</KeyboardAvoidingView>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: {
		flex: 1,
		backgroundColor: colors.background,
	},
	flex: {
		flex: 1,
	},
	content: {
		flexGrow: 1,
		paddingHorizontal: layout.screenPadding,
		paddingTop: 16,
		paddingBottom: 36,
		justifyContent: "center",
	},
	topBrand: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		marginBottom: 8,
	},
	brandIconWrap: {
		width: 38,
		height: 38,
		borderRadius: 12,
		backgroundColor: colors.primarySoft,
		alignItems: "center",
		justifyContent: "center",
	},
	brandName: {
		color: colors.primaryDark,
		letterSpacing: 1.2,
		fontWeight: "800",
	},
	mascotWrap: {
		alignItems: "center",
		marginBottom: -16,
		zIndex: 2,
	},
	mascot: {
		alignSelf: "center",
	},
	cardContainer: {
		backgroundColor: colors.surface,
		borderRadius: radii.card,
		borderWidth: 1,
		borderColor: colors.border,
		padding: spacing.xl,
		paddingTop: spacing.xxl,
		...shadows.card,
	},
	title: {
		color: colors.textPrimary,
		textAlign: "center",
	},
	subtitle: {
		color: colors.textSecondary,
		textAlign: "center",
		marginTop: 6,
		marginBottom: 4,
	},
	form: {
		marginTop: 20,
	},
});

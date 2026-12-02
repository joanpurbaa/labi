import { Image, type ImageStyle } from "expo-image";
import type { StyleProp } from "react-native";

const ICON3D = {
	"studio-microphone": require("../../assets/icons3d/studio-microphone.webp"),
	"spiral-calendar": require("../../assets/icons3d/spiral-calendar.webp"),
	"bar-chart": require("../../assets/icons3d/bar-chart.webp"),
	"open-book": require("../../assets/icons3d/open-book.webp"),
	memo: require("../../assets/icons3d/memo.webp"),
	clipboard: require("../../assets/icons3d/clipboard.webp"),
	bell: require("../../assets/icons3d/bell.webp"),
	sunrise: require("../../assets/icons3d/sunrise.webp"),
	sun: require("../../assets/icons3d/sun.webp"),
	"hot-beverage": require("../../assets/icons3d/hot-beverage.webp"),
	"crescent-moon": require("../../assets/icons3d/crescent-moon.webp"),
	"red-heart": require("../../assets/icons3d/red-heart.webp"),
	sparkles: require("../../assets/icons3d/sparkles.webp"),
	locked: require("../../assets/icons3d/locked.webp"),
} as const;

export type Icon3DName = keyof typeof ICON3D;

type Icon3DProps = {
	name: Icon3DName;
	size?: number;
	style?: StyleProp<ImageStyle>;
};

export function Icon3D({ name, size = 64, style }: Icon3DProps) {
	return (
		<Image
			source={ICON3D[name]}
			style={[
				{ width: size, height: size },
				style,
			]}
			contentFit="contain"
			accessibilityIgnoresInvertColors
		/>
	);
}
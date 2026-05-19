import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number, decimals = 2) {
	if (!bytes || bytes === 0) return "0 Bytes";
	const k = 1024;
	const dm = Math.max(0, decimals);
	const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];

	const sign = bytes < 0 ? "-" : "";
	const absBytes = Math.abs(bytes);

	const i = Math.max(
		0,
		Math.min(Math.floor(Math.log(absBytes) / Math.log(k)), sizes.length - 1),
	);

	return (
		sign +
		Number.parseFloat((absBytes / Math.pow(k, i)).toFixed(dm)) +
		" " +
		sizes[i]
	);
}

export function formatPhoneNumber(value: string) {
	const numbers = value.replace(/\D/g, "");
	if (numbers.length <= 3) return numbers;
	if (numbers.length <= 6) return `${numbers.slice(0, 3)} ${numbers.slice(3)}`;
	return `${numbers.slice(0, 3)} ${numbers.slice(3, 6)} ${numbers.slice(6, 10)}`;
}

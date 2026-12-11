const DANGEROUS_TAG_RE =
	/<\s*(script|foreignObject|iframe|object|embed|applet|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|foreignObject|iframe|object|embed|applet|meta|link)\b[^>]*\/?>/gi;
const EVENT_HANDLER_RE = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URI_RE =
	/(href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi;

/**
 * Sanitiza um SVG estático antes de persistir no catálogo do banco,
 * removendo tags executáveis, event handlers inline e URIs perigosas.
 */
export function sanitizeSvg(rawSvg: string, sourceLabel = "svg"): string {
	const trimmed = rawSvg.trim();
	if (!trimmed.startsWith("<svg") || !trimmed.includes("</svg>")) {
		throw new Error(`SVG inválido em ${sourceLabel}: tag <svg> ausente.`);
	}

	const sanitized = trimmed
		.replace(DANGEROUS_TAG_RE, "")
		.replace(EVENT_HANDLER_RE, "")
		.replace(DANGEROUS_URI_RE, '$1=""')
		.trim();

	if (!sanitized.startsWith("<svg") || !sanitized.includes("</svg>")) {
		throw new Error(
			`SVG inválido após sanitização em ${sourceLabel}: estrutura comprometida.`,
		);
	}

	return sanitized;
}

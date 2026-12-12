"use client";

import { Button } from "@gauss/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@gauss/ui/components/card";
import { Input } from "@gauss/ui/components/input";
import { Label } from "@gauss/ui/components/label";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import {
	convertAnonymousToPermanentAction,
	deleteAccountAction,
	deletePasskeyAction,
	disableTotpAction,
	generateBackupCodesAction,
	generateRecoveryCodesAction,
	getRecoveryCodeStatusAction,
	removeEmailAction,
	revokeRecoveryCodesAction,
	updateEmailAction,
	verifyStepUpAction,
} from "@/server/actions/auth.actions";

type PasskeyItem = {
	id: string;
	name?: string | null;
	credentialID?: string;
	createdAt?: string | Date;
};

type SessionItem = {
	id: string;
	token: string;
	createdAt: string | Date;
	expiresAt: string | Date;
	ipAddress?: string | null;
	userAgent?: string | null;
};

type TotpSetup = {
	totpURI: string;
	backupCodes: string[];
};

function messageOf(error: unknown): string {
	if (error instanceof Error) {
		return error.message;
	}
	if (error && typeof error === "object" && "message" in error) {
		return String((error as { message: unknown }).message);
	}
	return "Erro inesperado.";
}

function formatDate(value: string | Date | undefined): string {
	if (!value) {
		return "—";
	}
	return new Date(value).toLocaleString("pt-BR");
}

export function AuthTester() {
	const { data: sessionData, isPending, refetch } = authClient.useSession();
	const [busy, setBusy] = useState<string | null>(null);
	const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
	const [sessions, setSessions] = useState<SessionItem[]>([]);
	const [passkeyName, setPasskeyName] = useState("");
	const [email, setEmail] = useState("");
	const [totpCode, setTotpCode] = useState("");
	const [stepUpCode, setStepUpCode] = useState("");
	const [totpSetup, setTotpSetup] = useState<TotpSetup | null>(null);
	const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
	const [recoveryCode, setRecoveryCode] = useState("");
	const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
	const [recoveryRemaining, setRecoveryRemaining] = useState<number | null>(
		null,
	);

	const requestEpoch = useRef(0);

	const userId = sessionData?.user.id;
	const isAnonymous = sessionData?.user.isAnonymous ?? false;

	const run = useCallback(
		async <T,>(
			key: string,
			action: () => Promise<T>,
		): Promise<T | undefined> => {
			setBusy(key);
			try {
				return await action();
			} catch (error) {
				toast.error(messageOf(error));
				return undefined;
			} finally {
				setBusy(null);
			}
		},
		[],
	);

	const loadPasskeys = useCallback(async () => {
		const epoch = requestEpoch.current;
		const { data, error } = await authClient.passkey.listUserPasskeys();
		if (requestEpoch.current !== epoch) {
			return;
		}
		if (error) {
			throw new Error(error.message ?? "Falha ao listar passkeys.");
		}
		setPasskeys((data as PasskeyItem[] | null) ?? []);
	}, []);

	const loadSessions = useCallback(async () => {
		const epoch = requestEpoch.current;
		const { data, error } = await authClient.listSessions();
		if (requestEpoch.current !== epoch) {
			return;
		}
		if (error) {
			throw new Error(error.message ?? "Falha ao listar sessões.");
		}
		setSessions((data as SessionItem[] | null) ?? []);
	}, []);

	const loadRecoveryStatus = useCallback(async () => {
		const epoch = requestEpoch.current;
		const result = await getRecoveryCodeStatusAction();
		if (requestEpoch.current !== epoch) {
			return;
		}
		if (!result.ok) {
			throw new Error(result.error.message);
		}
		setRecoveryRemaining(result.data.remaining);
	}, []);

	const refreshLists = useCallback(async () => {
		await Promise.all([loadPasskeys(), loadSessions()]);
	}, [loadPasskeys, loadSessions]);

	useEffect(() => {
		requestEpoch.current += 1;
		setPasskeys([]);
		setSessions([]);
		setTotpSetup(null);
		setBackupCodes(null);
		setRecoveryCodes(null);
		setRecoveryRemaining(null);
		setStepUpCode("");
		setTotpCode("");
		setEmail("");
		setPasskeyName("");
		setRecoveryCode("");

		if (!userId) {
			return;
		}

		void refreshLists().catch((error) => toast.error(messageOf(error)));
		if (!isAnonymous) {
			void loadRecoveryStatus().catch(() => setRecoveryRemaining(null));
		}
	}, [userId, isAnonymous, refreshLists, loadRecoveryStatus]);

	async function refreshSession() {
		await refetch();
		await refreshLists().catch(() => undefined);
	}

	async function signInAnonymous() {
		await run("anonymous", async () => {
			const { error } = await authClient.signIn.anonymous();
			if (error) {
				throw new Error(error.message ?? "Falha ao entrar anonimamente.");
			}
			await refreshSession();
			toast.success("Sessão anônima criada.");
		});
	}

	async function signInPasskey() {
		await run("signin-passkey", async () => {
			const { error } = await authClient.signIn.passkey();
			if (error) {
				throw new Error(error.message ?? "Falha ao entrar com passkey.");
			}
			await refreshSession();
			toast.success("Login com passkey concluído.");
		});
	}

	async function signInWithRecoveryCode() {
		await run("signin-recovery", async () => {
			const { error } = await authClient.$fetch("/recovery-codes/verify", {
				method: "POST",
				body: { code: recoveryCode.trim() },
			});
			if (error) {
				throw new Error(
					error.message ?? "Código de recuperação inválido ou já utilizado.",
				);
			}
			setRecoveryCode("");
			await refreshSession();
			toast.success("Login com código de recuperação concluído.");
		});
	}

	async function addPasskey() {
		await run("add-passkey", async () => {
			const { error } = await authClient.passkey.addPasskey({
				name: passkeyName.trim() || undefined,
			});
			if (error) {
				throw new Error(error.message ?? "Falha ao adicionar passkey.");
			}
			setPasskeyName("");
			await refreshSession();
			toast.success("Passkey adicionada.");
		});
	}

	async function deletePasskey(id: string) {
		await run(`delete-passkey-${id}`, async () => {
			const result = await deletePasskeyAction({
				id,
				totpCode: stepUpCode,
			});
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			await refreshLists();
			toast.success("Passkey removida.");
		});
	}

	async function enableTotp() {
		await run("enable-totp", async () => {
			const { data, error } = await authClient.twoFactor.enable({
				method: "totp",
			});
			if (error) {
				throw new Error(error.message ?? "Falha ao habilitar TOTP.");
			}
			if (data?.method === "totp") {
				setBackupCodes(null);
				setTotpSetup({
					totpURI: data.totpURI,
					backupCodes: data.backupCodes,
				});
				toast.success("Escaneie o URI e confirme com um código.");
			}
		});
	}

	async function verifyTotp() {
		await run("verify-totp", async () => {
			const { error } = await authClient.twoFactor.verifyTotp({
				code: totpCode.trim(),
			});
			if (error) {
				throw new Error(error.message ?? "Código inválido.");
			}
			setTotpCode("");
			await refreshSession();
			toast.success("TOTP ativado.");
		});
	}

	async function disableTotp() {
		await run("disable-totp", async () => {
			const result = await disableTotpAction({ totpCode: stepUpCode });
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			setTotpCode("");
			setTotpSetup(null);
			setBackupCodes(null);
			await refreshSession();
			toast.success("TOTP desativado.");
		});
	}

	async function generateBackupCodes() {
		await run("backup-codes", async () => {
			const result = await generateBackupCodesAction({
				totpCode: stepUpCode,
			});
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			const nextBackupCodes = result.data.backupCodes;
			setBackupCodes(nextBackupCodes);
			setTotpSetup((current) =>
				current ? { ...current, backupCodes: nextBackupCodes } : current,
			);
			toast.success("Novos códigos de recuperação gerados.");
		});
	}

	async function confirmStepUp() {
		await run("step-up", async () => {
			const result = await verifyStepUpAction({ totpCode: stepUpCode });
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			toast.success("Confirmação válida por alguns minutos.");
		});
	}

	async function generateRecoveryCodes() {
		await run("generate-recovery", async () => {
			const result = await generateRecoveryCodesAction({
				totpCode: stepUpCode,
			});
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			setRecoveryCodes(result.data.codes);
			setRecoveryRemaining(result.data.codes.length);
			toast.success("Códigos de recuperação gerados. Guarde-os agora.");
		});
	}

	async function revokeRecoveryCodes() {
		if (
			!window.confirm(
				"Isso invalida todos os códigos de recuperação. Deseja continuar?",
			)
		) {
			return;
		}
		await run("revoke-recovery", async () => {
			const result = await revokeRecoveryCodesAction({
				totpCode: stepUpCode,
			});
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			setRecoveryCodes(null);
			setRecoveryRemaining(result.data.remaining);
			toast.success("Códigos de recuperação revogados.");
		});
	}

	async function saveEmail() {
		await run("save-email", async () => {
			const result = await updateEmailAction({ email, totpCode: stepUpCode });
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setEmail("");
			setStepUpCode("");
			await refreshSession();
			toast.success("E-mail atualizado.");
		});
	}

	async function removeEmail() {
		await run("remove-email", async () => {
			const result = await removeEmailAction({ totpCode: stepUpCode });
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			await refreshSession();
			toast.success("E-mail removido.");
		});
	}

	async function convertAnonymous() {
		await run("convert", async () => {
			const result = await convertAnonymousToPermanentAction();
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			await refreshSession();
			toast.success("Conta convertida em permanente.");
		});
	}

	async function revokeSession(token: string) {
		await run(`revoke-${token}`, async () => {
			const { error } = await authClient.revokeSession({ token });
			if (error) {
				throw new Error(error.message ?? "Falha ao revogar sessão.");
			}
			await refreshLists();
			toast.success("Sessão revogada.");
		});
	}

	async function revokeOtherSessions() {
		await run("revoke-others", async () => {
			const { error } = await authClient.revokeOtherSessions();
			if (error) {
				throw new Error(error.message ?? "Falha ao revogar sessões.");
			}
			await refreshLists();
			toast.success("Outras sessões revogadas.");
		});
	}

	async function signOut() {
		await run("signout", async () => {
			const { error } = await authClient.signOut();
			if (error) {
				throw new Error(error.message ?? "Falha ao sair.");
			}
			await refreshSession();
			toast.success("Sessão encerrada.");
		});
	}

	async function deleteAccount() {
		if (
			!window.confirm("Isso exclui a conta e todos os dados. Deseja continuar?")
		) {
			return;
		}
		await run("delete-account", async () => {
			const result = await deleteAccountAction({ totpCode: stepUpCode });
			if (!result.ok) {
				throw new Error(result.error.message);
			}
			setStepUpCode("");
			await refreshSession();
			toast.success("Conta excluída.");
		});
	}

	if (isPending) {
		return <p className="text-muted-foreground text-xs">Carregando sessão…</p>;
	}

	const user = sessionData?.user;

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
			<header className="flex flex-col gap-1">
				<h1 className="text-lg font-medium">Gauss — Auth tester</h1>
				<p className="text-muted-foreground text-xs">
					Interface simples para validar fluxos de autenticação.
				</p>
			</header>

			{!user ? (
				<Card>
					<CardHeader>
						<CardTitle>Entrar</CardTitle>
						<CardDescription>
							Sem sessão ativa. Comece anonimamente ou use uma passkey.
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-3">
						<div className="flex flex-wrap gap-2">
							<Button onClick={signInAnonymous} disabled={busy === "anonymous"}>
								Entrar anonimamente
							</Button>
							<Button
								variant="outline"
								onClick={signInPasskey}
								disabled={busy === "signin-passkey"}
							>
								Entrar com passkey
							</Button>
						</div>
						<div className="flex flex-wrap items-end gap-2 border-t pt-3">
							<div className="flex min-w-48 flex-1 flex-col gap-1">
								<Label htmlFor="recovery-code">Código de recuperação</Label>
								<Input
									id="recovery-code"
									value={recoveryCode}
									onChange={(event) => setRecoveryCode(event.target.value)}
									placeholder="XXXXX-XXXXX"
									autoComplete="one-time-code"
								/>
							</div>
							<Button
								variant="outline"
								onClick={signInWithRecoveryCode}
								disabled={busy === "signin-recovery" || !recoveryCode.trim()}
							>
								Entrar com código
							</Button>
						</div>
					</CardContent>
				</Card>
			) : (
				<>
					<Card>
						<CardHeader>
							<CardTitle>Conta</CardTitle>
							<CardDescription>
								{user.isAnonymous
									? "Conta anônima (temporária)"
									: "Conta permanente"}
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-1">
							<p>
								<strong>ID:</strong> {user.id}
							</p>
							<p>
								<strong>Nome:</strong> {user.name}
							</p>
							<p>
								<strong>E-mail:</strong>{" "}
								{user.emailIsPlaceholder ? "(não informado)" : user.email}
							</p>
							<p>
								<strong>TOTP:</strong>{" "}
								{user.twoFactorEnabled ? "ativo" : "inativo"}
							</p>
							<p>
								<strong>Papel:</strong> {user.role ?? "user"}
							</p>
						</CardContent>
					</Card>

					{user.twoFactorEnabled ? (
						<Card>
							<CardHeader>
								<CardTitle>Confirmação sensível</CardTitle>
								<CardDescription>
									Operações sensíveis exigem um código TOTP válido.
								</CardDescription>
							</CardHeader>
							<CardContent className="flex items-end gap-2">
								<div className="flex w-40 flex-col gap-1">
									<Label htmlFor="step-up-code">Código TOTP</Label>
									<Input
										id="step-up-code"
										inputMode="numeric"
										value={stepUpCode}
										onChange={(event) => setStepUpCode(event.target.value)}
										placeholder="123456"
										autoComplete="one-time-code"
									/>
								</div>
								<Button onClick={confirmStepUp} disabled={busy === "step-up"}>
									Confirmar código
								</Button>
								<p className="text-muted-foreground pb-1 text-xs">
									Vale por 5 minutos para alterar/remover e-mail, gerenciar
									passkeys, desativar TOTP e gerar códigos de recuperação.
								</p>
							</CardContent>
						</Card>
					) : null}

					{user.isAnonymous ? (
						<Card>
							<CardHeader>
								<CardTitle>Converter conta anônima</CardTitle>
								<CardDescription>
									Adicione uma passkey antes de converter.
								</CardDescription>
							</CardHeader>
							<CardContent>
								<Button
									onClick={convertAnonymous}
									disabled={busy === "convert"}
								>
									Tornar permanente
								</Button>
							</CardContent>
						</Card>
					) : null}

					<Card>
						<CardHeader>
							<CardTitle>Passkeys</CardTitle>
							<CardDescription>
								WebAuthn/FIDO2. Múltiplas passkeys por usuário.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3">
							{passkeys.length === 0 ? (
								<p className="text-muted-foreground text-xs">
									Nenhuma passkey cadastrada.
								</p>
							) : (
								<ul className="flex flex-col gap-2">
									{passkeys.map((item) => (
										<li
											key={item.id}
											className="flex items-center justify-between gap-2 border-b pb-2"
										>
											<div className="flex flex-col">
												<span>{item.name || "(sem nome)"}</span>
												<span className="text-muted-foreground text-xs">
													{formatDate(item.createdAt)}
												</span>
											</div>
											<Button
												variant="destructive"
												size="sm"
												onClick={() => deletePasskey(item.id)}
												disabled={busy === `delete-passkey-${item.id}`}
											>
												Remover
											</Button>
										</li>
									))}
								</ul>
							)}
							<div className="flex flex-wrap items-end gap-2">
								<div className="flex min-w-40 flex-1 flex-col gap-1">
									<Label htmlFor="passkey-name">Nome da passkey</Label>
									<Input
										id="passkey-name"
										value={passkeyName}
										onChange={(event) => setPasskeyName(event.target.value)}
										placeholder="Ex.: notebook"
									/>
								</div>
								<Button onClick={addPasskey} disabled={busy === "add-passkey"}>
									Adicionar passkey
								</Button>
							</div>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle>TOTP</CardTitle>
							<CardDescription>
								Autenticador (app) e códigos de recuperação de uso único.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3">
							<div className="flex flex-wrap gap-2">
								<Button
									onClick={enableTotp}
									disabled={
										busy === "enable-totp" ||
										user.isAnonymous === true ||
										user.twoFactorEnabled === true
									}
								>
									Habilitar TOTP
								</Button>
								{user.twoFactorEnabled ? (
									<Button
										variant="outline"
										onClick={disableTotp}
										disabled={busy === "disable-totp"}
									>
										Desativar TOTP
									</Button>
								) : null}
								<Button
									variant="outline"
									onClick={generateBackupCodes}
									disabled={busy === "backup-codes" || !user.twoFactorEnabled}
								>
									Gerar códigos de recuperação
								</Button>
							</div>
							{user.isAnonymous ? (
								<p className="text-muted-foreground text-xs">
									Contas anônimas não podem ativar TOTP. Converta a conta em
									permanente primeiro.
								</p>
							) : null}

							{totpSetup ? (
								<div className="flex flex-col gap-2 border p-2">
									<p className="font-medium">1. Configure no autenticador</p>
									<div className="flex flex-wrap items-center gap-4">
										<div className="w-fit rounded-md bg-white p-3">
											<QRCodeSVG
												value={totpSetup.totpURI}
												size={192}
												marginSize={2}
												level="M"
											/>
										</div>
										<div className="flex min-w-48 flex-1 flex-col gap-1">
											<p className="text-muted-foreground text-xs">
												Escaneie o QR code ou use o URI abaixo.
											</p>
											<code className="text-xs break-all">
												{totpSetup.totpURI}
											</code>
										</div>
									</div>
									<p className="font-medium">2. Códigos de recuperação</p>
									<code className="text-xs break-all">
										{totpSetup.backupCodes.join(" · ")}
									</code>
									<div className="flex flex-wrap items-end gap-2">
										<div className="flex w-40 flex-col gap-1">
											<Label htmlFor="totp-code">Código TOTP</Label>
											<Input
												id="totp-code"
												inputMode="numeric"
												value={totpCode}
												onChange={(event) => setTotpCode(event.target.value)}
												placeholder="123456"
											/>
										</div>
										<Button
											onClick={verifyTotp}
											disabled={busy === "verify-totp"}
										>
											Confirmar
										</Button>
									</div>
								</div>
							) : null}

							{backupCodes ? (
								<div className="flex flex-col gap-1 border p-2">
									<p className="font-medium">Códigos de recuperação</p>
									<code className="text-xs break-all">
										{backupCodes.join(" · ") || "(nenhum)"}
									</code>
								</div>
							) : null}
						</CardContent>
					</Card>

					{!user.isAnonymous ? (
						<Card>
							<CardHeader>
								<CardTitle>Recuperação de conta</CardTitle>
								<CardDescription>
									Códigos de uso único para entrar sem passkey e sem e-mail.
									Guarde-os fora do dispositivo.
								</CardDescription>
							</CardHeader>
							<CardContent className="flex flex-col gap-3">
								<p className="text-muted-foreground text-xs">
									Códigos restantes:{" "}
									{recoveryRemaining === null ? "—" : recoveryRemaining}
								</p>
								<div className="flex flex-wrap gap-2">
									<Button
										onClick={generateRecoveryCodes}
										disabled={busy === "generate-recovery"}
									>
										Gerar códigos
									</Button>
									<Button
										variant="outline"
										onClick={revokeRecoveryCodes}
										disabled={
											busy === "revoke-recovery" ||
											recoveryRemaining === null ||
											recoveryRemaining === 0
										}
									>
										Revogar todos
									</Button>
								</div>
								{user.twoFactorEnabled ? (
									<p className="text-muted-foreground text-xs">
										Exige o código TOTP de “Confirmação sensível”.
									</p>
								) : null}
								{recoveryCodes ? (
									<div className="flex flex-col gap-2 border p-2">
										<p className="font-medium">
											Códigos novos (exibidos uma única vez)
										</p>
										<div className="grid grid-cols-2 gap-1">
											{recoveryCodes.map((code) => (
												<code key={code} className="text-xs">
													{code}
												</code>
											))}
										</div>
										<Button
											variant="outline"
											size="sm"
											className="w-fit"
											onClick={() => setRecoveryCodes(null)}
										>
											Ocultar
										</Button>
									</div>
								) : null}
							</CardContent>
						</Card>
					) : null}

					<Card>
						<CardHeader>
							<CardTitle>E-mail opcional</CardTitle>
							<CardDescription>
								Adicione, altere ou remova. Nenhuma verificação é enviada.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-wrap items-end gap-2">
							<div className="flex min-w-48 flex-1 flex-col gap-1">
								<Label htmlFor="email">E-mail</Label>
								<Input
									id="email"
									type="email"
									value={email}
									onChange={(event) => setEmail(event.target.value)}
									placeholder="voce@exemplo.com"
								/>
							</div>
							<Button onClick={saveEmail} disabled={busy === "save-email"}>
								Salvar
							</Button>
							<Button
								variant="outline"
								onClick={removeEmail}
								disabled={busy === "remove-email"}
							>
								Remover e-mail
							</Button>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle>Sessões</CardTitle>
							<CardDescription>Sessões ativas desta conta.</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3">
							{sessions.length === 0 ? (
								<p className="text-muted-foreground text-xs">
									Nenhuma sessão listada.
								</p>
							) : (
								<ul className="flex flex-col gap-2">
									{sessions.map((item) => (
										<li
											key={item.id}
											className="flex items-center justify-between gap-2 border-b pb-2"
										>
											<div className="flex min-w-0 flex-col">
												<span className="truncate">
													{item.userAgent || "Dispositivo desconhecido"}
												</span>
												<span className="text-muted-foreground text-xs">
													{item.ipAddress || "IP desconhecido"} · expira{" "}
													{formatDate(item.expiresAt)}
												</span>
											</div>
											<Button
												variant="destructive"
												size="sm"
												onClick={() => revokeSession(item.token)}
												disabled={busy === `revoke-${item.token}`}
											>
												Revogar
											</Button>
										</li>
									))}
								</ul>
							)}
							<div className="flex flex-wrap gap-2">
								<Button
									variant="outline"
									onClick={revokeOtherSessions}
									disabled={busy === "revoke-others"}
								>
									Revogar outras sessões
								</Button>
								<Button
									variant="outline"
									onClick={signOut}
									disabled={busy === "signout"}
								>
									Sair
								</Button>
								<Button
									variant="destructive"
									onClick={deleteAccount}
									disabled={busy === "delete-account"}
								>
									Excluir conta
								</Button>
							</div>
						</CardContent>
					</Card>

					<Card size="sm">
						<CardHeader>
							<CardTitle>Sessão bruta</CardTitle>
						</CardHeader>
						<CardContent>
							<pre className="overflow-x-auto text-xs">
								{JSON.stringify(sessionData, null, 2)}
							</pre>
						</CardContent>
					</Card>
				</>
			)}
		</div>
	);
}

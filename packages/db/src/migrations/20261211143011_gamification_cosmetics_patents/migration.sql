CREATE TYPE "patent" AS ENUM('observador', 'aprendiz_numerico', 'calculista', 'estrategista', 'analista', 'investigador', 'mestre_do_padrao', 'pensador_quantitativo', 'sabio_de_gauss');--> statement-breakpoint
CREATE TABLE "cosmetic_item" (
	"code" text PRIMARY KEY,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"svg" text NOT NULL,
	"rarity" text DEFAULT 'common' NOT NULL,
	"price_sparks" integer DEFAULT 0 NOT NULL,
	"unlock_criteria" jsonb DEFAULT '{}' NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cosmetic_item_kind_check" CHECK ("kind" IN ('avatar', 'badge', 'medal', 'frame', 'title', 'reward_icon', 'profile_background', 'rank')),
	CONSTRAINT "cosmetic_item_rarity_check" CHECK ("rarity" IN ('common', 'uncommon', 'rare', 'epic', 'legendary')),
	CONSTRAINT "cosmetic_item_price_sparks_check" CHECK ("price_sparks" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reward_transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"currency" text DEFAULT 'sparks' NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"reference_id" text,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_transaction_currency_check" CHECK ("currency" IN ('sparks', 'xp')),
	CONSTRAINT "reward_transaction_amount_check" CHECK ("amount" <> 0)
);
--> statement-breakpoint
CREATE TABLE "user_cosmetic_item" (
	"user_id" text,
	"item_code" text,
	"source" text NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_cosmetic_item_pkey" PRIMARY KEY("user_id","item_code"),
	CONSTRAINT "user_cosmetic_item_source_check" CHECK ("source" IN ('default', 'achievement', 'purchase', 'patent', 'admin', 'event'))
);
--> statement-breakpoint
ALTER TABLE "achievement" ADD COLUMN "category" text DEFAULT 'progress' NOT NULL;--> statement-breakpoint
ALTER TABLE "achievement" ADD COLUMN "tier" text;--> statement-breakpoint
ALTER TABLE "achievement" ADD COLUMN "icon_code" text;--> statement-breakpoint
ALTER TABLE "achievement" ADD COLUMN "rarity" text DEFAULT 'common' NOT NULL;--> statement-breakpoint
ALTER TABLE "achievement" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "xp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "patent" "patent" DEFAULT 'observador'::"patent" NOT NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "sparks_balance" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "selected_avatar_code" text;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "selected_frame_code" text;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "selected_title_code" text;--> statement-breakpoint
ALTER TABLE "player_profile" ADD COLUMN "pinned_badge_codes" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE INDEX "cosmetic_item_kind_enabled_idx" ON "cosmetic_item" ("kind","enabled");--> statement-breakpoint
CREATE INDEX "reward_transaction_userId_createdAt_idx" ON "reward_transaction" ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "reward_transaction_idempotency_uq" ON "reward_transaction" ("user_id","currency","reason","reference_id") WHERE "reference_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "user_cosmetic_item_itemCode_idx" ON "user_cosmetic_item" ("item_code");--> statement-breakpoint
CREATE INDEX "player_profile_xp_idx" ON "player_profile" ("xp" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "achievement" ADD CONSTRAINT "achievement_icon_code_cosmetic_item_code_fkey" FOREIGN KEY ("icon_code") REFERENCES "cosmetic_item"("code") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "reward_transaction" ADD CONSTRAINT "reward_transaction_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_cosmetic_item" ADD CONSTRAINT "user_cosmetic_item_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_cosmetic_item" ADD CONSTRAINT "user_cosmetic_item_item_code_cosmetic_item_code_fkey" FOREIGN KEY ("item_code") REFERENCES "cosmetic_item"("code") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_selected_avatar_code_cosmetic_item_code_fkey" FOREIGN KEY ("selected_avatar_code") REFERENCES "cosmetic_item"("code") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_selected_frame_code_cosmetic_item_code_fkey" FOREIGN KEY ("selected_frame_code") REFERENCES "cosmetic_item"("code") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_selected_title_code_cosmetic_item_code_fkey" FOREIGN KEY ("selected_title_code") REFERENCES "cosmetic_item"("code") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "achievement" ADD CONSTRAINT "achievement_tier_check" CHECK ("tier" IS NULL OR "tier" IN ('bronze', 'silver', 'gold'));--> statement-breakpoint
ALTER TABLE "achievement" ADD CONSTRAINT "achievement_rarity_check" CHECK ("rarity" IN ('common', 'uncommon', 'rare', 'epic', 'legendary'));--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_xp_check" CHECK ("xp" >= 0);--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_sparks_check" CHECK ("sparks_balance" >= 0);--> statement-breakpoint
ALTER TABLE "player_profile" ADD CONSTRAINT "player_profile_pinned_badges_len_check" CHECK (jsonb_typeof("pinned_badge_codes") = 'array' AND jsonb_array_length("pinned_badge_codes") <= 3);
--> statement-breakpoint
ALTER TABLE public.cosmetic_item ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.user_cosmetic_item ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.reward_transaction ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY cosmetic_item_select ON public.cosmetic_item
	FOR SELECT TO gauss_runtime
	USING (app_private.current_user_id() IS NOT NULL OR app_private.is_admin());
--> statement-breakpoint
CREATE POLICY cosmetic_item_insert ON public.cosmetic_item
	FOR INSERT TO gauss_runtime
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY cosmetic_item_update ON public.cosmetic_item
	FOR UPDATE TO gauss_runtime
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY cosmetic_item_delete ON public.cosmetic_item
	FOR DELETE TO gauss_runtime
	USING (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY user_cosmetic_item_select ON public.user_cosmetic_item
	FOR SELECT TO gauss_runtime
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());
--> statement-breakpoint
CREATE POLICY user_cosmetic_item_insert ON public.user_cosmetic_item
	FOR INSERT TO gauss_runtime
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY user_cosmetic_item_update ON public.user_cosmetic_item
	FOR UPDATE TO gauss_runtime
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY user_cosmetic_item_delete ON public.user_cosmetic_item
	FOR DELETE TO gauss_runtime
	USING (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY reward_transaction_select ON public.reward_transaction
	FOR SELECT TO gauss_runtime
	USING (user_id = app_private.current_user_id() OR app_private.is_admin());
--> statement-breakpoint
CREATE POLICY reward_transaction_insert ON public.reward_transaction
	FOR INSERT TO gauss_runtime
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY reward_transaction_update ON public.reward_transaction
	FOR UPDATE TO gauss_runtime
	USING (app_private.is_admin())
	WITH CHECK (app_private.is_admin());
--> statement-breakpoint
CREATE POLICY reward_transaction_delete ON public.reward_transaction
	FOR DELETE TO gauss_runtime
	USING (app_private.is_admin());
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_private.grant_cosmetic_item_self(
	p_user_id text,
	p_item_code text,
	p_source text,
	p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_current_user_id text := app_private.current_user_id();
BEGIN
	IF v_current_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	IF p_user_id <> v_current_user_id AND NOT app_private.is_admin() THEN
		RAISE EXCEPTION 'cannot grant cosmetic item for another user' USING ERRCODE = '42501';
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM public.cosmetic_item
		WHERE code = p_item_code AND enabled = true
	) THEN
		RAISE EXCEPTION 'unknown or disabled cosmetic item' USING ERRCODE = '22023';
	END IF;

	INSERT INTO public.user_cosmetic_item (user_id, item_code, source, metadata)
	VALUES (p_user_id, p_item_code, p_source, coalesce(p_metadata, '{}'::jsonb))
	ON CONFLICT (user_id, item_code) DO NOTHING;

	RETURN FOUND;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_private.record_reward_transaction_self(
	p_user_id text,
	p_currency text,
	p_amount integer,
	p_reason text,
	p_reference_id text DEFAULT NULL,
	p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
	v_current_user_id text := app_private.current_user_id();
	v_inserted boolean := false;
BEGIN
	IF v_current_user_id IS NULL THEN
		RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
	END IF;

	IF p_user_id <> v_current_user_id AND NOT app_private.is_admin() THEN
		RAISE EXCEPTION 'cannot record reward transaction for another user' USING ERRCODE = '42501';
	END IF;

	IF p_currency NOT IN ('sparks', 'xp') OR p_amount = 0 THEN
		RAISE EXCEPTION 'invalid reward transaction input' USING ERRCODE = '22023';
	END IF;

	IF p_reference_id IS NOT NULL THEN
		INSERT INTO public.reward_transaction (
			user_id,
			currency,
			amount,
			reason,
			reference_id,
			metadata
		)
		VALUES (
			p_user_id,
			p_currency,
			p_amount,
			p_reason,
			p_reference_id,
			coalesce(p_metadata, '{}'::jsonb)
		)
		ON CONFLICT (user_id, currency, reason, reference_id)
		WHERE reference_id IS NOT NULL
		DO NOTHING;

		v_inserted := FOUND;
	ELSE
		INSERT INTO public.reward_transaction (
			user_id,
			currency,
			amount,
			reason,
			reference_id,
			metadata
		)
		VALUES (
			p_user_id,
			p_currency,
			p_amount,
			p_reason,
			NULL,
			coalesce(p_metadata, '{}'::jsonb)
		);

		v_inserted := FOUND;
	END IF;

	IF NOT v_inserted THEN
		RETURN false;
	END IF;

	IF p_currency = 'sparks' THEN
		UPDATE public.player_profile
		SET sparks_balance = sparks_balance + p_amount
		WHERE user_id = p_user_id
			AND sparks_balance + p_amount >= 0;

		IF NOT FOUND THEN
			RAISE EXCEPTION 'insufficient sparks balance' USING ERRCODE = '22023';
		END IF;
	ELSIF p_currency = 'xp' THEN
		UPDATE public.player_profile
		SET xp = xp + p_amount
		WHERE user_id = p_user_id
			AND xp + p_amount >= 0;

		IF NOT FOUND THEN
			RAISE EXCEPTION 'invalid xp balance' USING ERRCODE = '22023';
		END IF;
	END IF;

	RETURN true;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app_private.grant_cosmetic_item_self(text, text, text, jsonb) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app_private.record_reward_transaction_self(text, text, integer, text, text, jsonb) FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gauss_runtime') THEN
		GRANT EXECUTE ON FUNCTION app_private.grant_cosmetic_item_self(text, text, text, jsonb) TO gauss_runtime;
		GRANT EXECUTE ON FUNCTION app_private.record_reward_transaction_self(text, text, integer, text, text, jsonb) TO gauss_runtime;
	END IF;
END
$$;
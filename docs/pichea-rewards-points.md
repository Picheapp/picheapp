# PICHEA Rewards: redeemable points and badges

- Set `PICHEA_REWARDS_POINTS_UI=1` only on a tested environment after applying the read-only reward progress migration.
- Existing reward credit entries and redemption costs remain unchanged. One existing visit credit is displayed as 100 redeemable points (backend still settles in whole credits). The profile level points are separate: no automatic conversion, expiry, cash value or reduction of existing balances.
- Customers earn visit credits through the existing verified check-in claim. A merchant can list a prize or discount with conditions and stock. The merchant validates the existing one-use redemption code in its dashboard; there is no automatic discount at checkout.
- Badges are visual achievements derived from verified visits and used reward histories. The progress snapshot is server-only and read-only. Anonymous/direct reads stay disabled.
- Before launching: run below tests, verify merchant, guest and authenticated user paths against an isolated database with existing reward schema, then validate a two-account claim/redeem/merchant confirmation, concurrent attempts, stock floor and one-time code.
- Unit tests: `node --test tests/reward-progress.test.mjs`. The progress function was also tested in a local disposable Postgres fixture for balances and anonymous access denial. No production migration, real reward redemption or business settings have been applied from this branch.

# Operational Runbooks

## Runbook 1: Stuck Payment (Order Pending, Money Debited)

**Trigger:** Customer reports money debited but order still shows "pending" / "verifying payment"

### Steps

1. **Check payment event log** in Admin → Orders → [Order] → Payment Events
   - Look for `processing_state = 'failed'` on a webhook event
   - Check `error_message` field

2. **Query Razorpay Dashboard** for the payment ID
   - Settings → Payment Links or find via Razorpay payment ID
   - Confirm payment status in Razorpay

3. **Trigger manual reconciliation** (available in Admin → Reports → Reconciliation)
   - System fetches canonical status from Razorpay for all pending payments older than 10 minutes

4. **If Razorpay shows "captured" but order is still pending:**
   - Run the reconciliation job manually via admin API
   - Or update `payments.status = 'captured'` and `orders.status = 'paid'` via service-role SQL
   - **Always log this action in audit_logs manually**

5. **If Razorpay shows "failed":**
   - Confirm with customer their bank statement
   - If money was debited from customer but Razorpay shows failed: escalate to Razorpay support with payment ID
   - Do NOT refund until Razorpay confirms the payment state

6. **Notify customer** via support with status update

---

## Runbook 2: Webhook Processing Failure

**Trigger:** Alert — webhook backlog > SLA threshold, or dead-letter queue has events

### Steps

1. Check `payment_events` table for `processing_state = 'failed'`
   ```sql
   SELECT * FROM payment_events
   WHERE processing_state = 'failed'
   ORDER BY received_at DESC LIMIT 20;
   ```

2. Read `error_message` — common causes:
   - Database connection timeout: retry the event
   - Duplicate key (already processed): mark as `skipped`
   - Invalid state transition: investigate manually

3. **Replay a failed webhook** (Admin → Reports → Webhook Replay):
   - System re-fetches canonical Razorpay state and re-applies
   - Never re-send the raw payload — always re-verify from provider

4. **Check queue health** — view BullMQ dead-letter queue in Admin → Settings → Queue Status

---

## Runbook 3: Inventory Inconsistency

**Trigger:** Alert — negative ATS, reserved > on_hand, or ledger/balance mismatch

### Steps

1. Run inventory reconciliation report:
   ```sql
   SELECT variant_id,
     on_hand, reserved, safety_stock,
     (on_hand - reserved - safety_stock) AS ats
   FROM inventory_balances
   WHERE (on_hand - reserved - safety_stock) < 0
     OR reserved > on_hand;
   ```

2. Cross-reference with `inventory_movements` ledger to identify when the discrepancy appeared

3. Check for expired reservations not yet cleaned up:
   ```sql
   SELECT * FROM inventory_reservations
   WHERE state = 'active' AND expires_at < NOW();
   ```
   Run `cleanup_expired_reservations()` if needed

4. **Never manually adjust `reserved`** — only run `release_reservation()` function

5. Adjust `on_hand` only via `inventory_movements` insert + `inventory_balances` update with matching movement record

6. Log all manual adjustments in audit_logs

---

## Runbook 4: Restore from Backup

**Trigger:** Data corruption, accidental deletion, or disaster recovery

### Steps

1. **Stop all write traffic** — enable maintenance mode in Admin → Settings

2. **Identify restore point** in Supabase Dashboard → Database → Backups
   - Use point-in-time recovery if available on your plan

3. **Restore to a NEW project** first — never restore directly to production without verification

4. **Verify restored data**:
   - Latest orders present
   - Inventory balances match expected state
   - Payment events intact

5. **Switch production database URL** in Vercel env vars to the restored database

6. **Re-run any missing webhook events** (use Razorpay dashboard webhook replay for recent events)

7. **Re-enable traffic** — disable maintenance mode

8. **Document the incident** — what happened, what was lost, what was recovered

---

## Runbook 5: Scanner False Match

**Trigger:** Customer reports seeing someone else's story, or admin receives mismatch report

### Steps

1. **Immediately revoke access** to the incorrectly shown story — set `visibility = 'private'`

2. **Log the incident** in audit_logs as `scanner:false_match`

3. **Identify the scan record** — check scanner API logs for the scan attempt:
   - What confidence score was returned?
   - Was the unique per-item marker verified?
   - What design was matched?

4. **Adjust confidence threshold** if needed — do not deploy threshold changes without re-running the full test dataset

5. **Notify the affected customer** — the story owner — via support

6. **If a marker failure (post-wash):** flag the physical_item marker as `degraded`, require manual claim

7. **Never lower the threshold below the calibrated minimum** — it's better to show "retry" than to show the wrong person's story

---

## Runbook 6: Security Incident

**Trigger:** Admin login anomaly, unusual export, privilege escalation alert

### Steps

1. **Immediately revoke sessions** for the affected account (Admin → Staff → Revoke Sessions)

2. **Review audit_logs** for the account:
   ```sql
   SELECT * FROM audit_logs
   WHERE actor_id = '<user_id>'
   ORDER BY created_at DESC LIMIT 100;
   ```

3. **Rotate affected secrets** if service credentials may be exposed:
   - Razorpay: generate new webhook secret in Razorpay Dashboard, update Vercel env var
   - Supabase service role key: generate new key, update Vercel env var
   - Shiprocket: change password, update env var

4. **Preserve evidence** — do not delete logs or audit entries

5. **Notify owner** immediately

6. **File incident report** documenting: what happened, what was accessed, what was done

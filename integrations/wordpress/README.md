# EdgeUno quote intake

The GitHub Pages quote form uses EdgeUno’s WordPress site to receive requests. The form automatically offers direct submission when the receiver reports that it is ready. When the receiver is unavailable, buyers can send the prepared request in their email app or use the existing EdgeUno contact page.

## Install on EdgeUno WordPress

1. Download [edgeuno-quotes.zip](../../downloads/edgeuno-quotes.zip). In WordPress, open **Plugins → Add New Plugin → Upload Plugin**, select the ZIP, then install and activate **EdgeUno Quote Intake**.
2. Open [the receiver status](https://edgeuno.com/wp-json/edgeuno-quotes/v1/status). A working installation returns `{"version":1,"accepting":true}`. The preview checks this automatically. The intake account needs permission to create the plugin’s queue tables during activation.
3. Confirm outbound mail from WordPress can reach the EdgeUno sales mailbox and that WordPress scheduled events run. The quote record is written before the buyer sees a reference. Sales email and optional Zoho delivery run separately. WordPress records email handoff to its mailer; the destination mailbox is the place to verify delivery.
4. In **Tools → EdgeUno quotes**, open a reference to see its details and mail/CRM status. Failed deliveries can be retried here. Pending sales inquiries are eligible for CRM delivery after its configuration is completed.
5. Use a staging installation and an approved test mailbox to check submission and delivery before handling customer inquiries. Confirm the same receipt is returned when the same request is retried.

Approved erasure requests in WordPress remove the local contact and request data. The receipt stays as an opaque identifier. Apply EdgeUno’s usual retention and erasure process to any delivered mail or CRM records.

## Connect Zoho CRM

Create an OAuth client for the EdgeUno Zoho organization, an active Leads assignment rule, and a **unique, writable text field** on Leads for the quote reference. Configure the following values on the WordPress server, using deployment environment variables or `wp-config.php`. Store credentials in EdgeUno’s normal secret manager.

| Setting | Value |
| --- | --- |
| `EDGEUNO_ZOHO_REGION` | Zoho account region, for example `US` or `EU` |
| `EDGEUNO_ZOHO_CLIENT_ID` | OAuth client ID |
| `EDGEUNO_ZOHO_CLIENT_SECRET` | OAuth client secret |
| `EDGEUNO_ZOHO_REFRESH_TOKEN` | Refresh token for the EdgeUno CRM organization |
| `EDGEUNO_ZOHO_REFERENCE_FIELD` | API name of the unique Leads text field for the receipt |
| `EDGEUNO_ZOHO_ASSIGNMENT_RULE_ID` | ID of the active Leads assignment rule |

Authorize `ZohoCRM.modules.leads.CREATE`, `ZohoCRM.modules.leads.READ` and `ZohoCRM.settings.fields.READ`. The reference appears in WordPress and the CRM record. Check the actual record owner in Zoho to verify assignment for a given market.

[Zoho Leads insert API](https://www.zoho.com/crm/developer/docs/api/v8/insert-records.html) · [WordPress scheduled events](https://developer.wordpress.org/plugins/cron/)

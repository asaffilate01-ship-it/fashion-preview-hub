# Physical inventory preparation

The inventory-authorised /admin/size-stock page reads current pooled stock without seeding, shows reservations, accepts exact count per approved garment size and exports a balanced CSV with proposed variant identifiers. It deliberately makes no inventory changes. An incomplete, negative, unbalanced, reserved or multiple-row pool cannot be exported.

Before migrating, pause new checkout, reconcile all Stripe sessions, and verify physical counts. Implement and test exact inventory-row allocation, legacy session reconciliation, paid/cancel/expiry, packing and refund restocking before activating a size-level checkout. Do not use these worksheets as evidence of deployed size-level reservations.

Department search now links directly to structured quote requests for specialist concepts. The desktop Explore menu groups existing categories and services, the mobile menu is retained, and the PWA no longer forces portrait orientation. Catalogue GET no longer seeds merchandise. Verify initial provisioning through the authorised admin inventory workflow.

import type { DefaultTheme } from 'vitepress'

/** Same paths as admin-en.ts under /el/ — keep the two in lockstep. */
export const adminSidebarEl: DefaultTheme.SidebarItem[] = [
  {
    text: 'Ξεκινώντας',
    items: [
      { text: 'Καλώς ήρθατε', link: '/el/admin/' },
      { text: 'Πρώτα βήματα', link: '/el/admin/getting-started/first-steps' },
      { text: 'Σύνδεση & κωδικός', link: '/el/admin/getting-started/sign-in' },
      { text: 'Ρόλοι & ομάδα', link: '/el/admin/getting-started/roles-and-team' },
      { text: 'Σύνδεση εφαρμογής AI', link: '/el/admin/getting-started/ai-apps' },
      { text: 'Πίνακας ελέγχου', link: '/el/admin/getting-started/dashboard' },
      { text: 'Αναζήτηση & παλέτα εντολών', link: '/el/admin/getting-started/search-and-command-palette' },
      { text: 'Στο κινητό', link: '/el/admin/getting-started/on-a-phone' },
      { text: 'Τι νέο υπάρχει', link: '/el/admin/getting-started/whats-new' },
    ],
  },
  {
    text: 'Πωλήσεις',
    items: [
      { text: 'Παραγγελίες', link: '/el/admin/sales/orders' },
      { text: 'Επιστροφές χρημάτων και αμφισβητήσεις', link: '/el/admin/sales/refunds-and-disputes' },
      { text: 'Υπαναχωρήσεις', link: '/el/admin/sales/withdrawals' },
      { text: 'Πηγή παραγγελίας', link: '/el/admin/sales/order-source' },
      { text: 'Αποδείξεις και πιστωτικά παραστατικά', link: '/el/admin/sales/receipts' },
      { text: 'Αποδείξεις courier και locker', link: '/el/admin/sales/movement-receipts' },
      { text: 'Καλάθια', link: '/el/admin/sales/carts' },
      { text: 'Τζίρος', link: '/el/admin/sales/turnover' },
      { text: 'Κέρδος', link: '/el/admin/sales/profit' },
      { text: 'Έξοδα', link: '/el/admin/sales/expenses' },
    ],
  },
  {
    text: 'Κατάλογος',
    items: [
      { text: 'Προϊόντα', link: '/el/admin/catalog/products' },
      { text: 'Εξαγωγή και εισαγωγή', link: '/el/admin/catalog/export' },
      { text: 'Μετακίνηση από το WooCommerce', link: '/el/admin/catalog/woocommerce' },
      { text: 'Κατηγορίες', link: '/el/admin/catalog/categories' },
      { text: 'Μάρκες', link: '/el/admin/catalog/brands' },
      { text: 'Κατασκευαστές', link: '/el/admin/catalog/manufacturers' },
      { text: 'Χαρακτηριστικά & τιμές', link: '/el/admin/catalog/attributes-and-values' },
      { text: 'Ομάδες παραλλαγών', link: '/el/admin/catalog/variant-groups' },
      { text: 'Εικόνες', link: '/el/admin/catalog/images' },
      { text: 'Ετικέτες', link: '/el/admin/catalog/tags' },
      { text: 'Κριτικές', link: '/el/admin/catalog/reviews' },
    ],
  },
  {
    text: 'Πελάτες',
    items: [
      { text: 'Πελάτες & διευθύνσεις', link: '/el/admin/customers/users-and-addresses' },
      { text: 'Μηνύματα & Feedback', link: '/el/admin/customers/messages-and-feedback' },
      { text: 'Απαντήσεις φορμών', link: '/el/admin/customers/form-answers' },
      { text: 'Αγαπημένα', link: '/el/admin/customers/favourites' },
      { text: 'Ειδοποιήσεις προϊόντων', link: '/el/admin/customers/product-alerts' },
      { text: 'Ειδοποιήσεις', link: '/el/admin/customers/notifications' },
      { text: 'Εταιρικοί πελάτες', link: '/el/admin/customers/business-customers' },
      { text: 'Ομάδες πελατών & τιμοκατάλογοι', link: '/el/admin/customers/groups-and-price-lists' },
      { text: 'Loyalty', link: '/el/admin/customers/loyalty' },
      { text: 'Συνδρομές newsletter', link: '/el/admin/customers/subscriptions' },
      { text: 'Καμπάνιες newsletter', link: '/el/admin/customers/campaigns' },
      { text: 'Εξαγωγή δεδομένων (GDPR)', link: '/el/admin/customers/data-exports' },
    ],
  },
  {
    text: 'Marketing',
    items: [
      { text: 'Προσφορές', link: '/el/admin/marketing/promotions' },
      { text: 'Κωδικοί κουπονιών', link: '/el/admin/marketing/coupon-codes' },
      { text: 'Εξαργυρώσεις', link: '/el/admin/marketing/redemptions' },
      { text: 'Δωροκάρτες', link: '/el/admin/marketing/gift-cards' },
      { text: 'Συστάσεις', link: '/el/admin/marketing/recommendations' },
      { text: 'Αναφορά αγορών από τον διακομιστή', link: '/el/admin/marketing/server-side-purchases' },
    ],
  },
  {
    text: 'Περιεχόμενο',
    items: [
      { text: 'Σελίδες', link: '/el/admin/content/pages' },
      { text: 'Page Builder', link: '/el/admin/content/page-builder' },
      { text: 'Ελεύθερη ενότητα', link: '/el/admin/content/free-section' },
      { text: 'Καρτέλες, πίνακες και γραφήματα', link: '/el/admin/content/tabs-tables-charts' },
      { text: 'Παράθυρα και μενού', link: '/el/admin/content/windows-and-menus' },
      { text: 'Πακέτα τιμών', link: '/el/admin/content/price-plans' },
      { text: 'Κείμενα καταστήματος', link: '/el/admin/content/storefront-texts' },
      { text: 'Ανακατευθύνσεις', link: '/el/admin/content/redirects' },
      {
        text: 'Blog',
        items: [
          { text: 'Άρθρα', link: '/el/admin/content/blog/posts' },
          { text: 'Κατηγορίες, συντάκτες & ετικέτες', link: '/el/admin/content/blog/categories-authors-tags' },
          { text: 'Σχόλια', link: '/el/admin/content/blog/comments' },
        ],
      },
    ],
  },
  {
    text: 'Μεταφορικά',
    items: [
      { text: 'Καθημερινή ρουτίνα αποστολών', link: '/el/admin/shipping/daily-routine' },
      { text: 'ACS Courier', link: '/el/admin/shipping/acs' },
      { text: 'BoxNow', link: '/el/admin/shipping/boxnow' },
    ],
  },
  {
    text: 'Ρυθμίσεις',
    items: [
      { text: 'Προφίλ καταστήματος', link: '/el/admin/settings/store-profile' },
      { text: 'Ρυθμίσεις καταστήματος', link: '/el/admin/settings/store-settings' },
      { text: 'Μέθοδοι πληρωμής', link: '/el/admin/settings/payment-methods' },
      { text: 'Πάροχοι αποστολών', link: '/el/admin/settings/shipping-providers' },
      { text: 'Ζώνες αποστολής', link: '/el/admin/settings/shipping-zones' },
      { text: 'Συντελεστές ΦΠΑ', link: '/el/admin/settings/vat-rates' },
      { text: 'Email', link: '/el/admin/settings/emails' },
      { text: 'Γλώσσες & μεταφράσεις', link: '/el/admin/settings/languages-and-translations' },
      { text: 'Cache', link: '/el/admin/settings/cache' },
    ],
  },
  {
    text: 'Βοήθεια',
    items: [
      { text: 'Αυτόματες εργασίες', link: '/el/admin/help/automatic-tasks' },
      { text: 'Συχνές ερωτήσεις', link: '/el/admin/faq' },
      { text: 'Πότε καλώ την υποστήριξη', link: '/el/admin/help/contact-support' },
    ],
  },
]

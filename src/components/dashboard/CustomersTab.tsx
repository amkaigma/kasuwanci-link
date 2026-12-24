import { useMemo, useState, type FormEvent } from 'react';
import {
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  syncTenantCustomersFromOrders,
  upsertTenantCustomer,
} from '../../services/platformService';
import type { StoreOrder, TenantCustomer } from '../../types/store';
import { buildWhatsAppUrl, formatNaira } from '../../utils/formatters';

interface CustomersTabProps {
  businessId: string;
  tenantId: string;
  customers: TenantCustomer[];
  orders: StoreOrder[];
}

export function CustomersTab({
  businessId,
  tenantId,
  customers,
  orders,
}: CustomersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.deliveryLocation || '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const handleSyncOrders = async () => {
    setErrorMessage('');
    setNotice('');
    if (orders.length === 0) {
      setNotice('No orders recorded yet to sync customers from.');
      return;
    }
    setSyncing(true);
    try {
      const count = await syncTenantCustomersFromOrders(businessId, tenantId, orders);
      setNotice(`Synced ${count} customer record${count === 1 ? '' : 's'} from your storefront orders.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to sync customers.');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddCustomer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');
    setNotice('');
    setSaving(true);
    try {
      await upsertTenantCustomer(businessId, tenantId, {
        name,
        phone,
        deliveryLocation,
      });
      setName('');
      setPhone('');
      setDeliveryLocation('');
      setModalOpen(false);
      setNotice('Customer record saved.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
            Customers ({customers.length})
          </h2>
          <p className="mt-1 text-sm text-[#475950]">
            Private customer directory isolated to your business ({tenantId}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {orders.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncOrders()}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync from Orders
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setModalOpen(true);
            }}
            className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5C88B]" />
            Add Customer
          </button>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]">
          {errorMessage}
        </div>
      )}

      {notice && (
        <div role="status" className="p-3.5 rounded-xl bg-[#EDF5F0] border border-[#0F2E22]/25 text-sm font-medium text-[#0F2E22]">
          {notice}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#6B7A72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search customers by name, phone, area..."
          aria-label="Search customers"
          className="w-full min-h-10 pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 focus:outline-none focus:border-[#0F2E22]"
        />
      </div>

      {customers.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-3">
          <Users className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
          <h3 className="font-display text-xl font-semibold text-[#0F2E22]">
            No Customer Records Yet
          </h3>
          <p className="text-sm text-[#475950] max-w-md mx-auto">
            {orders.length > 0
              ? 'You already have storefront orders. Click "Sync from Orders" above to populate your customer directory.'
              : 'Customer records appear here once you add them or sync from completed storefront orders.'}
          </p>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-[#0F2E22]/12 text-center text-sm text-[#475950]">
          No customers match your search.
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-[#0F2E22]/12 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#0F2E22]/10 bg-[#FAF7F0] text-xs font-semibold text-[#5E6E66]">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Delivery Area</th>
                  <th className="py-3 px-4 text-right">Orders</th>
                  <th className="py-3 px-4 text-right">Total Spend</th>
                  <th className="py-3 px-4 text-right">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F2E22]/10 text-sm">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.customerId} className="hover:bg-[#FAF7F0]/60">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F2E22]">{customer.name}</div>
                      <div className="text-xs font-mono-num text-[#6B7A72]">{customer.phone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475950]">
                      {customer.deliveryLocation ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#8A631D]" />
                          {customer.deliveryLocation}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-medium text-[#0F2E22]">
                      {customer.orderCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#0F2E22]">
                      {formatNaira(customer.totalSpent)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <a
                        href={buildWhatsAppUrl(
                          customer.phone,
                          `Hello ${customer.name}, thank you for patronizing our store on Kasuwanci Link.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/18 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#8A631D]" />
                        WhatsApp
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#0F2E22]/15 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#0F2E22]">
                Add Customer Record
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#FAF7F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomer} className="space-y-3.5">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Full Name *
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aisha Bello"
                  className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                />
              </div>

              <div>
                <label htmlFor="cust-phone" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Phone / WhatsApp Number *
                </label>
                <input
                  id="cust-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 08031234567"
                  className="w-full min-h-10 px-3 py-2 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                />
              </div>

              <div>
                <label htmlFor="cust-loc" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Delivery Location (Optional)
                </label>
                <input
                  id="cust-loc"
                  type="text"
                  value={deliveryLocation}
                  onChange={(e) => setDeliveryLocation(e.target.value)}
                  placeholder="e.g. Karewa GRA, Jimeta"
                  className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-10 px-4 py-2 text-sm font-medium text-[#354B41] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-10 inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

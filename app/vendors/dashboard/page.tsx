export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-navy text-white p-8 pt-28">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-4xl mb-4">Vendor Dashboard</h1>
        <p className="text-white/45 mb-8">Coming soon! This is where vendors can manage their deals.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
            <h2 className="text-lg font-bold mb-2">My Deals</h2>
            <p className="text-white/45">View and manage your active deals</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
            <h2 className="text-lg font-bold mb-2">Analytics</h2>
            <p className="text-white/45">Track coupon redemptions and metrics</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-lg p-6">
            <h2 className="text-lg font-bold mb-2">Settings</h2>
            <p className="text-white/45">Update your profile and preferences</p>
          </div>
        </div>
      </div>
    </div>
  );
}

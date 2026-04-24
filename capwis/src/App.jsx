import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import FinancialDashboard from './pages/FinancialDashboard'
import Payment from './pages/Payment'
import Invoice from './pages/Invoice'
import Commissions from './pages/Commissions'
import Reports from './pages/Reports'

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        {/* Navigation Bar */}
        <nav className="bg-gray-800 text-white shadow-lg">
          <div className="container mx-auto px-4">
            <div className="flex justify-between items-center py-4">
              <h1 className="text-2xl font-bold">Financial Dashboard</h1>
              <div className="space-x-4">
                <Link to="/" className="hover:bg-gray-700 px-3 py-2 rounded transition">
                  Dashboard
                </Link>
                <Link to="/payments" className="hover:bg-gray-700 px-3 py-2 rounded transition">
                  Payments
                </Link>
                <Link to="/invoices" className="hover:bg-gray-700 px-3 py-2 rounded transition">
                  Invoices
                </Link>
                <Link to="/commissions" className="hover:bg-gray-700 px-3 py-2 rounded transition">
                  Commissions
                </Link>
                <Link to="/reports" className="hover:bg-gray-700 px-3 py-2 rounded transition">
                  Reports
                </Link>
              </div>
            </div>
          </div>
        </nav>

        {/* Page Content */}
        <div className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/" element={<FinancialDashboard />} />
            <Route path="/payments" element={<Payment />} />
            <Route path="/invoices" element={<Invoice />} />
            <Route path="/commissions" element={<Commissions />} />
            <Route path="/reports" element={<Reports />} />
          </Routes>
        </div>
      </div>
    </Router>
  )
}

export default App
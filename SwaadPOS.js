const { useState, useEffect } = React;

        const menuData = [
            { id: 1, category: "Veg Starters", name: "Paneer Chilli (Half)", price: 90 },
            { id: 2, category: "Veg Starters", name: "Paneer Chilli (Full)", price: 180 },
            { id: 3, category: "Veg Starters", name: "Manchurian (Half)", price: 50 },
            { id: 4, category: "Veg Starters", name: "Manchurian (Full)", price: 100 },
            { id: 5, category: "Noodles", name: "Veg Noodles (Half)", price: 50 },
            { id: 6, category: "Noodles", name: "Veg Noodles (Full)", price: 100 },
            { id: 7, category: "Noodles", name: "Non-Veg Noodles (Half)", price: 60 },
            { id: 8, category: "Noodles", name: "Non-Veg Noodles (Full)", price: 120 },
            { id: 9, category: "Non-Veg Starters", name: "Chicken Pakoda (Half)", price: 90 },
            { id: 10, category: "Non-Veg Starters", name: "Chicken Pakoda (Full)", price: 180 },
            { id: 11, category: "Non-Veg Starters", name: "Chilli Chicken (Half)", price: 100 },
            { id: 12, category: "Non-Veg Starters", name: "Chilli Chicken (Full)", price: 200 },
            { id: 13, category: "Non-Veg Starters", name: "Double Egg Omelette", price: 40 },
            { id: 14, category: "Non-Veg Starters", name: "Single Egg Omelette", price: 20 },
            { id: 15, category: "Rolls", name: "Veg Roll", price: 50 },
            { id: 16, category: "Rolls", name: "Paneer Roll", price: 70 },
            { id: 17, category: "Lachha Rolls", name: "Double Egg Chicken Roll", price: 80 },
            { id: 18, category: "Lachha Rolls", name: "Single Egg Chicken Roll", price: 70 },
            { id: 19, category: "Plain Rolls", name: "Double Egg Chicken Roll", price: 70 },
            { id: 20, category: "Plain Rolls", name: "Single Egg Chicken Roll", price: 60 },
            { id: 21, category: "Soups", name: "Veg Soup", price: 30 },
            { id: 22, category: "Soups", name: "Non-Veg Soup", price: 40 }
        ];

        function App() {
            const [isLocked, setIsLocked] = useState(true);
            const [pinInput, setPinInput] = useState("");
            const [cart, setCart] = useState([]);
            const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
            const [view, setView] = useState("pos"); // pos or eod
            const [dailySales, setDailySales] = useState([]);

            // Load saved data on start
            useEffect(() => {
                const saved = localStorage.getItem("swaadDailySales");
                if (saved) {
                    setDailySales(JSON.parse(saved));
                }
            }, []);

            const handleUnlock = (e) => {
                e.preventDefault();
                if (pinInput === "2026") {
                    setIsLocked(false);
                    setPinInput("");
                } else {
                    alert("Incorrect PIN");
                    setPinInput("");
                }
            };

            const addToCart = (item) => {
                const existing = cart.find(c => c.id === item.id);
                if (existing) {
                    setCart(cart.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c));
                } else {
                    setCart([...cart, { ...item, qty: 1 }]);
                }
            };

            const updateQty = (id, delta) => {
                setCart(cart.map(c => {
                    if (c.id === id) {
                        return { ...c, qty: c.qty + delta };
                    }
                    return c;
                }).filter(c => c.qty > 0));
            };

            const getCartTotal = () => cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

            const checkout = () => {
                if (cart.length === 0) return;
                const newOrder = {
                    id: Date.now(),
                    time: new Date().toLocaleTimeString(),
                    items: cart,
                    total: getCartTotal()
                };
                const updatedSales = [...dailySales, newOrder];
                setDailySales(updatedSales);
                localStorage.setItem("swaadDailySales", JSON.stringify(updatedSales));
                setCart([]);
                setIsMobileCartOpen(false);
                alert("Order Saved successfully!");
            };

            const clearEOD = () => {
                if (confirm("Are you sure you want to clear today's sales data?")) {
                    setDailySales([]);
                    localStorage.removeItem("swaadDailySales");
                }
            };

            if (isLocked) {
                return (
                    <div className="flex items-center justify-center h-screen bg-red-800">
                        <div className="bg-white p-8 rounded-lg shadow-xl text-center w-80">
                            <h1 className="text-2xl font-bold text-red-800 mb-2">Swaad POS</h1>
                            <p className="text-sm text-gray-500 mb-6">Enter PIN to unlock</p>
                            <form onSubmit={handleUnlock}>
                                <input 
                                    type="password" 
                                    value={pinInput}
                                    onChange={(e) => setPinInput(e.target.value)}
                                    className="w-full text-center border-2 border-gray-300 rounded p-2 text-2xl mb-4 focus:outline-none focus:border-red-600"
                                    placeholder="****"
                                    autoFocus
                                />
                                <button type="submit" className="w-full bg-red-700 text-white p-3 rounded font-bold hover:bg-red-800 transition">
                                    Unlock
                                </button>
                            </form>
                        </div>
                    </div>
                );
            }

            const totalRevenue = dailySales.reduce((sum, order) => sum + order.total, 0);

            return (
                <div className="app-shell flex flex-col h-screen overflow-hidden">
                    {/* Header */}
                    <div className="app-header bg-red-800 text-white p-3 flex justify-between items-center shadow-md z-10">
                        <h1 className="text-lg font-bold">Swaad by Sagarika</h1>
                        <div className="app-nav flex space-x-2">
                            <button onClick={() => setView('pos')} className={`px-4 py-1 rounded text-sm ${view === 'pos' ? 'bg-amber-500 text-red-900 font-bold' : 'bg-red-700'}`}>
                                <i className="fa-solid fa-utensils mr-2"></i>POS
                            </button>
                            <button onClick={() => setView('eod')} className={`px-4 py-1 rounded text-sm ${view === 'eod' ? 'bg-amber-500 text-red-900 font-bold' : 'bg-red-700'}`}>
                                <i className="fa-solid fa-chart-line mr-2"></i>End of Day
                            </button>
                            <button onClick={() => setIsLocked(true)} className="px-3 py-1 bg-gray-700 rounded text-sm hover:bg-gray-600">
                                <i className="fa-solid fa-lock"></i>
                            </button>
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="main-content flex flex-1 overflow-hidden">
                        {view === 'pos' ? (
                            <>
                                {/* Menu Area */}
                                <div className="menu-panel w-2/3 p-2 overflow-y-auto bg-amber-50">
                                    <div className="menu-grid grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                                        {menuData.map(item => (
                                            <div 
                                                key={item.id} 
                                                onClick={() => addToCart(item)}
                                                className="menu-item bg-white border-2 border-orange-200 rounded p-2 cursor-pointer hover:border-red-500 hover:shadow-md transition flex flex-col justify-between h-20"
                                            >
                                                <div className="text-[11px] font-semibold leading-tight text-gray-800 line-clamp-2">{item.name}</div>
                                                <div className="text-red-700 font-bold text-xs mt-1">₹{item.price}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Cart Area */}
                                <div className={`cart-panel w-1/3 bg-white border-l border-gray-200 flex flex-col shadow-inner ${isMobileCartOpen ? "mobile-cart-open" : ""}`}>
                                    <div className="cart-heading p-3 border-b bg-gray-50 flex justify-between items-center">
                                        <button onClick={() => setIsMobileCartOpen(!isMobileCartOpen)} className="cart-toggle font-bold text-gray-700 text-sm">
                                            <span>Current Order <span className="cart-count">({cart.reduce((sum, item) => sum + item.qty, 0)})</span></span>
                                            <span className="mobile-cart-total">₹{getCartTotal()}</span>
                                            <i className="fa-solid fa-chevron-up mobile-cart-chevron"></i>
                                        </button>
                                        <button onClick={() => setCart([])} className="text-red-500 text-xs hover:underline">Clear</button>
                                    </div>
                                    
                                    <div className="cart-items flex-1 overflow-y-auto p-2">
                                        {cart.length === 0 ? (
                                            <div className="text-center text-gray-400 mt-10 text-sm">Cart is empty</div>
                                        ) : (
                                            cart.map(item => (
                                                <div key={item.id} className="flex justify-between items-center bg-gray-50 p-2 rounded mb-1 text-sm border border-gray-100">
                                                    <div className="flex-1">
                                                        <div className="font-medium text-[11px] text-gray-800">{item.name}</div>
                                                        <div className="text-gray-500 text-[10px]">₹{item.price}</div>
                                                    </div>
                                                    <div className="flex items-center space-x-2 bg-white rounded border px-1">
                                                        <button onClick={() => updateQty(item.id, -1)} className="text-red-500 px-1 font-bold">-</button>
                                                        <span className="w-4 text-center text-xs font-bold">{item.qty}</span>
                                                        <button onClick={() => updateQty(item.id, 1)} className="text-green-600 px-1 font-bold">+</button>
                                                    </div>
                                                    <div className="w-12 text-right font-bold text-xs text-red-800">
                                                        ₹{item.price * item.qty}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    <div className="cart-summary p-3 bg-red-50 border-t border-red-100">
                                        <div className="flex justify-between items-center mb-3">
                                            <span className="font-bold text-gray-700">Total:</span>
                                            <span className="text-2xl font-bold text-red-800">₹{getCartTotal()}</span>
                                        </div>
                                        <button 
                                            onClick={checkout}
                                            disabled={cart.length === 0}
                                            className={`w-full py-3 rounded font-bold text-lg text-white ${cart.length === 0 ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700 shadow-lg'}`}
                                        >
                                            Checkout & Save
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* End of Day Area */
                            <div className="eod-panel flex-1 p-6 overflow-y-auto bg-gray-50">
                                <div className="max-w-4xl mx-auto">
                                    <div className="revenue-card bg-white p-6 rounded-lg shadow-md mb-6 flex justify-between items-center border-l-4 border-red-800">
                                        <div>
                                            <h2 className="text-gray-500 font-bold uppercase text-sm">Today's Revenue</h2>
                                            <div className="text-4xl font-bold text-green-700 mt-1">₹{totalRevenue}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-gray-500 font-bold uppercase text-sm">Total Orders</div>
                                            <div className="text-2xl font-bold text-gray-800 mt-1">{dailySales.length}</div>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-lg shadow-md overflow-hidden">
                                        <div className="flex justify-between items-center p-4 border-b bg-gray-50">
                                            <h3 className="font-bold text-gray-700">Order History</h3>
                                            <button onClick={clearEOD} className="text-red-600 hover:underline text-sm font-semibold">
                                                <i className="fa-solid fa-trash-can mr-1"></i> Clear Data
                                            </button>
                                        </div>
                                        <div className="p-0">
                                            {dailySales.length === 0 ? (
                                                <div className="p-8 text-center text-gray-400">No sales recorded today yet.</div>
                                            ) : (
                                                <div className="eod-table-scroll overflow-x-auto">
                                                <table className="w-full text-left text-sm">
                                                    <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                                                        <tr>
                                                            <th className="p-3">Time</th>
                                                            <th className="p-3">Items Sold</th>
                                                            <th className="p-3 text-right">Total</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                        {dailySales.map(order => (
                                                            <tr key={order.id} className="hover:bg-gray-50">
                                                                <td className="p-3 text-gray-500">{order.time}</td>
                                                                <td className="p-3">
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {order.items.map(item => (
                                                                            <span key={item.id} className="bg-orange-100 text-orange-800 text-[10px] px-2 py-1 rounded">
                                                                                {item.qty}x {item.name}
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                </td>
                                                                <td className="p-3 text-right font-bold text-green-700">₹{order.total}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            );
        }

        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(<App />);

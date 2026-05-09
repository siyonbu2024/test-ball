const fs = require('fs');

const filePath = 'apps/game-client/src/app/profile/page.tsx';
let content = fs.readFileSync(filePath, 'utf-8');

// The file currently has ProfilePage() {
//    <div ... (JSX starts immediately - missing state and return)
// We need to inject the state declarations, handlers, and return( wrapper

const FUNCTION_START = 'export default function ProfilePage() {\n';
const JSX_START = '    <div className="flex items-center gap-6">';

const preamble = `export default function ProfilePage() {
    const { t } = useLanguage()
    const router = useRouter()
    const [profile, setProfile] = useState(null)
    const [matchHistory, setMatchHistory] = useState([])
    const [financialHistory, setFinancialHistory] = useState([])
    const [loading, setLoading] = useState(true)
    const [uploading, setUploading] = useState(false)
    const [notification, setNotification] = useState(null)
    const fileInputRef = useRef(null)

    const [activeTab, setActiveTab] = useState('history')

    // Bank Edit State
    const [isEditingBank, setIsEditingBank] = useState(false)
    const [savingBank, setSavingBank] = useState(false)
    const [bankForm, setBankForm] = useState({
        bank_name: '',
        bank_account_number: '',
        bank_account_name: ''
    })

    // Withdrawal State
    const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false)
    const [isBankInfoModalOpen, setIsBankInfoModalOpen] = useState(false)
    const [isWithdrawSuccessModalOpen, setIsWithdrawSuccessModalOpen] = useState(false)
    const [withdrawAmount, setWithdrawAmount] = useState('')
    const [withdrawing, setWithdrawing] = useState(false)

    useEffect(() => {
        if (profile) {
            setBankForm({
                bank_name: profile.bank_name || '',
                bank_account_number: profile.bank_account_number || '',
                bank_account_name: profile.bank_account_name || ''
            })
        }
    }, [profile])

    const handleSaveBankInfo = async () => {
        if (!bankForm.bank_name || !bankForm.bank_account_number || !bankForm.bank_account_name) {
            setNotification({ type: 'error', message: t('profile.notifications.fillAllFields') })
            return
        }
        setSavingBank(true)
        try {
            await authApi.updateProfile(bankForm)
            setProfile(prev => prev ? { ...prev, ...bankForm } : prev)
            setNotification({ type: 'success', message: t('profile.notifications.saveBankSuccess') })
            setIsEditingBank(false)
        } catch (error) {
            console.error('Failed to update bank info:', error)
            setNotification({ type: 'error', message: t('profile.notifications.saveBankFailed') })
        } finally {
            setSavingBank(false)
        }
    }

    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => { setNotification(null) }, 3000)
            return () => clearTimeout(timer)
        }
    }, [notification])

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) {
            setNotification({ type: 'error', message: t('profile.notifications.invalidImage') })
            return
        }
        if (file.size > 50 * 1024 * 1024) {
            setNotification({ type: 'error', message: t('profile.notifications.imageTooLarge') })
            return
        }
        setUploading(true)
        try {
            const base64 = await new Promise((resolve, reject) => {
                const reader = new FileReader()
                reader.onload = (event) => {
                    const img = new Image()
                    img.onload = () => {
                        const canvas = document.createElement('canvas')
                        const MAX_SIZE = 256
                        let width = img.width
                        let height = img.height
                        if (width > height) {
                            if (width > MAX_SIZE) { height = Math.round((height * MAX_SIZE) / width); width = MAX_SIZE }
                        } else {
                            if (height > MAX_SIZE) { width = Math.round((width * MAX_SIZE) / height); height = MAX_SIZE }
                        }
                        canvas.width = width
                        canvas.height = height
                        const ctx = canvas.getContext('2d')
                        ctx.drawImage(img, 0, 0, width, height)
                        resolve(canvas.toDataURL('image/jpeg', 0.7))
                    }
                    img.onerror = reject
                    img.src = event.target?.result
                }
                reader.onerror = reject
                reader.readAsDataURL(file)
            })
            const response = await authApi.updateProfile({ profile_picture_url: base64 })
            if (response.data.success) {
                setProfile(prev => prev ? { ...prev, profile_picture_url: base64 } : prev)
                setNotification({ type: 'success', message: t('profile.notifications.uploadSuccess') })
            }
        } catch (error) {
            console.error('Failed to upload profile picture:', error)
            setNotification({ type: 'error', message: t('profile.notifications.uploadFailed') })
        } finally {
            setUploading(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    const handleWithdraw = async () => {
        const amount = parseFloat(withdrawAmount)
        if (isNaN(amount) || amount < 300) {
            setNotification({ type: 'error', message: t('profile.notifications.withdrawMin') })
            return
        }
        if (amount > (profile?.balance || 0)) {
            setNotification({ type: 'error', message: t('profile.notifications.insufficientFunds') })
            return
        }
        setWithdrawing(true)
        try {
            await paymentApi.requestWithdrawal(amount)
            setIsWithdrawModalOpen(false)
            setWithdrawAmount('')
            setIsWithdrawSuccessModalOpen(true)
            const [profileRes, requestsRes] = await Promise.all([
                authApi.getProfile(),
                paymentApi.getRequests()
            ])
            setProfile(profileRes.data)
            processFinancialHistory(profileRes.data.transactions, requestsRes.data)
        } catch (error) {
            console.error('Withdrawal failed:', error)
            setNotification({ type: 'error', message: error.response?.data?.message || t('profile.notifications.withdrawFailed') })
        } finally {
            setWithdrawing(false)
        }
    }

    const processFinancialHistory = (transactions, requests) => {
        const pendingOrRejectedRequests = requests.filter(r =>
            r.status === 'PENDING' || r.status === 'REJECTED'
        )
        const merged = [...transactions, ...pendingOrRejectedRequests].sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        setFinancialHistory(merged)
    }

    useEffect(() => {
        const token = localStorage.getItem('access_token')
        if (!token) { router.push('/login'); return }
        const loadData = async () => {
            try {
                const [profileRes, historyRes, requestsRes] = await Promise.all([
                    authApi.getProfile(),
                    matchmakingApi.getHistory(),
                    paymentApi.getRequests()
                ])
                setProfile(profileRes.data)
                setMatchHistory(historyRes.data.history)
                processFinancialHistory(profileRes.data.transactions, requestsRes.data)
            } catch (error) {
                console.error('Failed to load data', error)
                router.push('/login')
            } finally {
                setLoading(false)
            }
        }
        loadData()
    }, [router])

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-[#0a1628] to-slate-900 flex items-center justify-center text-white">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
        )
    }

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
    }

    const formatDateTime = (dateString) => {
        return new Date(dateString).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    }

    const getTransactionTypeLabel = (type) => {
        switch (type) {
            case 'DEPOSIT': return t('profile.transactionTypes.deposit')
            case 'WITHDRAWAL': return t('profile.transactionTypes.withdrawal')
            case 'ENTRY_FEE': return t('profile.transactionTypes.entryFee')
            case 'PRIZE': return t('profile.transactionTypes.prize')
            case 'REFUND': return t('profile.transactionTypes.refund')
            default: return type
        }
    }

    const getTransactionColor = (type) => {
        if (type === 'DEPOSIT' || type === 'PRIZE' || type === 'REFUND') return 'text-green-400'
        if (type === 'WITHDRAWAL' || type === 'ENTRY_FEE') return 'text-red-400'
        return 'text-blue-400'
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-[#0a1628] to-slate-900 text-white pb-20">
            {/* Header */}
            <header className="sticky top-0 bg-slate-900/95 backdrop-blur-xl border-b border-cyan-500/30 z-50 px-4 py-3 flex justify-between items-center">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.push('/dashboard')}
                        className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5 text-white" />
                    </button>
                    <h1 className="text-lg font-bold text-white">{t('profile.title')}</h1>
                </div>
                <div>
                    <LanguageSwitcher />
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
                {/* Profile Card */}
                <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-cyan-500/30 p-6">
                    <div className="flex items-center gap-6">
`;

// Find the boundary between the FUNCTION_START and JSX start
const funcStartIdx = content.indexOf(FUNCTION_START);
if (funcStartIdx === -1) {
    console.error('Could not find function start marker!');
    process.exit(1);
}

// Reconstruct file
const beforeFunc = content.substring(0, funcStartIdx);
const afterFuncStart = content.substring(funcStartIdx + FUNCTION_START.length);

// afterFuncStart should now start with the JSX
const newContent = beforeFunc + preamble + afterFuncStart;

// Also check if the last `}` for the JSX is followed by `)` and final `}` 
// The file ends with:
// }      <- closing of notification block
//         </div>    <- closing of the outer <div>  
//     )              <- closing of return(
// }                  <- closing of function
// This currently looks: }\n        </div>\n    )\n}\n

fs.writeFileSync(filePath, newContent, 'utf-8');
console.log('Profile page reconstructed successfully!');

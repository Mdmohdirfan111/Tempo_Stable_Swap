// Global Variables
let currentModal = 'from';
let swapContract;
let countdownInterval;
let ownerAddress;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    startGMTimer();
});

async function initializeApp() {
    try {
        // Check if already connected
        if (window.ethereum && window.ethereum.selectedAddress) {
            await connectWallet();
        }
        
        // Initialize contract
        await initializeContract();
        
        // Set default tokens
        updateTokenDisplay('from', TOKENS[0]);
        updateTokenDisplay('to', TOKENS[1]);
        
        // Event listeners
        setupEventListeners();
    } catch (error) {
        console.error('Initialization error:', error);
    }
}

function setupEventListeners() {
    // Listen for account changes
    if (window.ethereum) {
        window.ethereum.on('accountsChanged', handleAccountsChanged);
        window.ethereum.on('chainChanged', () => window.location.reload());
    }
}

async function handleAccountsChanged(accounts) {
    if (accounts.length === 0) {
        disconnectWallet();
    } else {
        await connectWallet();
    }
}

async function initializeContract() {
    if (!swapContract && window.ethereum) {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        swapContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
        
        // Get owner address
        try {
            ownerAddress = await swapContract.owner();
        } catch (error) {
            console.error('Error getting owner:', error);
        }
    }
}

// GM Tempo Function
function sendGM() {
    const gmButton = document.getElementById('gmButton');
    const originalText = gmButton.innerHTML;
    
    // Show success animation
    gmButton.innerHTML = '<span class="gm-icon">✨</span><span class="gm-text">GM Tempo!</span>';
    gmButton.style.background = 'var(--success)';
    
    showNotification('GM Tempo! 🌅 Have a great day!', 'success');
    
    // Reset button after 2 seconds
    setTimeout(() => {
        gmButton.innerHTML = originalText;
        gmButton.style.background = '';
    }, 2000);
    
    // Reset timer
    resetGMTimer();
}

// GM Timer
function startGMTimer() {
    const timerElement = document.getElementById('gmTimer');
    
    function updateTimer() {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        
        const diff = tomorrow - now;
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        
        timerElement.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    
    updateTimer();
    countdownInterval = setInterval(updateTimer, 1000);
}

function resetGMTimer() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
    }
    startGMTimer();
}

// Token Selection Modal
function openTokenModal(type) {
    currentModal = type;
    const modal = document.getElementById('tokenModal');
    const tokenList = document.querySelector('.token-list');
    
    // Populate token list
    tokenList.innerHTML = TOKENS.map(token => `
        <div class="token-list-item" onclick="selectToken('${type}', ${JSON.stringify(token).replace(/"/g, '&quot;')})">
            <span class="token-list-icon">${token.icon}</span>
            <div class="token-list-info">
                <div class="token-list-symbol">${token.symbol}</div>
                <div class="token-list-name">${token.name}</div>
            </div>
        </div>
    `).join('');
    
    modal.classList.add('active');
}

function closeTokenModal() {
    document.getElementById('tokenModal').classList.remove('active');
}

function selectToken(type, token) {
    updateTokenDisplay(type, token);
    closeTokenModal();
    updateSwapRate();
    handleFromAmountChange();
}

function updateTokenDisplay(type, token) {
    document.getElementById(`${type}TokenIcon`).textContent = token.icon;
    document.getElementById(`${type}TokenSymbol`).textContent = token.symbol;
    
    // Store selected token address
    const tokenData = TOKENS.find(t => t.symbol === token.symbol);
    document.getElementById(`${type}TokenAddress`).value = tokenData.address;
}

// Swap Functionality
async function handleFromAmountChange() {
    const fromAmount = document.getElementById('fromAmount').value;
    
    if (!fromAmount || parseFloat(fromAmount) <= 0) {
        document.getElementById('toAmount').value = '';
        document.getElementById('feeAmount').textContent = '0.0000';
        document.getElementById('minReceived').textContent = '0.0000';
        return;
    }
    
    try {
        const fromToken = getSelectedToken('from');
        const toToken = getSelectedToken('to');
        
        if (!swapContract) {
            await initializeContract();
        }
        
        // Get quote from contract
        const amountIn = ethers.utils.parseUnits(fromAmount, 18);
        const amountOut = await swapContract.getQuote(fromToken.address, toToken.address, amountIn);
        
        const formattedOut = ethers.utils.formatUnits(amountOut, 18);
        const fee = parseFloat(fromAmount) * 0.0001; // 0.01%
        
        document.getElementById('toAmount').value = formattedOut;
        document.getElementById('feeAmount').textContent = fee.toFixed(6);
        document.getElementById('minReceived').textContent = (parseFloat(formattedOut) * 0.995).toFixed(6);
        
        updateSwapRate();
    } catch (error) {
        console.error('Error getting quote:', error);
    }
}

function getSelectedToken(type) {
    const symbol = document.getElementById(`${type}TokenSymbol`).textContent;
    return TOKENS.find(t => t.symbol === symbol);
}

function updateSwapRate() {
    const fromToken = getSelectedToken('from');
    const toToken = getSelectedToken('to');
    
    document.getElementById('swapRate').textContent = 
        `1 ${fromToken.symbol} = 0.9999 ${toToken.symbol}`;
}

function swapTokens() {
    const fromToken = getSelectedToken('from');
    const toToken = getSelectedToken('to');
    
    // Swap token displays
    updateTokenDisplay('from', toToken);
    updateTokenDisplay('to', fromToken);
    
    // Clear inputs
    document.getElementById('fromAmount').value = '';
    document.getElementById('toAmount').value = '';
    
    updateSwapRate();
}

function setMaxAmount() {
    const fromToken = getSelectedToken('from');
    const balanceElement = document.getElementById(`balance-${fromToken.symbol}`);
    const balance = balanceElement ? balanceElement.textContent : '0';
    
    document.getElementById('fromAmount').value = balance;
    handleFromAmountChange();
}

// Execute Swap
async function executeSwap() {
    try {
        if (!isWalletConnected()) {
            showNotification('Please connect wallet first', 'warning');
            return;
        }
        
        const fromAmount = document.getElementById('fromAmount').value;
        if (!fromAmount || parseFloat(fromAmount) <= 0) {
            showNotification('Please enter amount', 'warning');
            return;
        }
        
        const fromToken = getSelectedToken('from');
        const toToken = getSelectedToken('to');
        
        if (fromToken.symbol === toToken.symbol) {
            showNotification('Cannot swap same token', 'warning');
            return;
        }
        
        // Show loading
        const swapButton = document.getElementById('swapButton');
        const originalText = swapButton.innerHTML;
        swapButton.innerHTML = '<span class="loading"></span> Swapping...';
        swapButton.disabled = true;
        
        // Get signer
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();
        const contractWithSigner = swapContract.connect(signer);
        
        // Check allowance
        const tokenContract = new ethers.Contract(fromToken.address, ERC20_ABI, signer);
        const amountIn = ethers.utils.parseUnits(fromAmount, 18);
        const allowance = await tokenContract.allowance(await signer.getAddress(), CONTRACT_ADDRESS);
        
        if (allowance.lt(amountIn)) {
            // Approve tokens
            showNotification('Approving tokens...', 'info');
            const approveTx = await tokenContract.approve(CONTRACT_ADDRESS, amountIn);
            await approveTx.wait();
            showNotification('Approval successful', 'success');
        }
        
        // Execute swap
        const tx = await contractWithSigner.swap(fromToken.address, toToken.address, amountIn);
        showNotification('Swap submitted...', 'info');
        
        // Wait for confirmation
        const receipt = await tx.wait();
        
        // Find swap event
        const swapEvent = receipt.events?.find(e => e.event === 'Swapped');
        if (swapEvent) {
            const amountOut = ethers.utils.formatUnits(swapEvent.args.amountOut, 18);
            showNotification(`Swapped ${fromAmount} ${fromToken.symbol} to ${amountOut} ${toToken.symbol}`, 'success');
        }
        
        // Reset button
        swapButton.innerHTML = originalText;
        swapButton.disabled = false;
        
        // Update balances
        await loadUserBalances();
        
        // Clear input
        document.getElementById('fromAmount').value = '';
        handleFromAmountChange();
        
        // Check if user is owner and update owner panel
        await checkAndUpdateOwnerPanel();
        
    } catch (error) {
        console.error('Swap error:', error);
        showNotification(error.message || 'Swap failed', 'error');
        
        // Reset button
        const swapButton = document.getElementById('swapButton');
        swapButton.innerHTML = 'Swap Tokens <i class="fas fa-arrow-right"></i>';
        swapButton.disabled = false;
    }
}

// Owner Functions
async function checkAndUpdateOwnerPanel() {
    if (!isWalletConnected() || !swapContract) return;
    
    try {
        const userAddress = getUserAddress();
        const ownerSection = document.getElementById('ownerSection');
        
        if (userAddress.toLowerCase() === ownerAddress?.toLowerCase()) {
            ownerSection.classList.remove('hidden');
            
            // Get accumulated fees
            const fees = await swapContract.accumulatedFees();
            const formattedFees = ethers.utils.formatUnits(fees, 18);
            document.getElementById('accumulatedFees').textContent = `${formattedFees} pathUSD`;
        } else {
            ownerSection.classList.add('hidden');
        }
    } catch (error) {
        console.error('Error checking owner:', error);
    }
}

async function claimFees() {
    try {
        if (!isWalletConnected()) {
            showNotification('Please connect wallet', 'warning');
            return;
        }
        
        const claimButton = document.querySelector('.claim-fees-btn');
        const originalText = claimButton.innerHTML;
        claimButton.innerHTML = '<span class="loading"></span> Claiming...';
        claimButton.disabled = true;
        
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();
        const contractWithSigner = swapContract.connect(signer);
        
        const tx = await contractWithSigner.claimFees();
        showNotification('Claiming fees...', 'info');
        
        await tx.wait();
        showNotification('Fees claimed successfully!', 'success');
        
        // Update fees display
        document.getElementById('accumulatedFees').textContent = '0.00 pathUSD';
        
        claimButton.innerHTML = originalText;
        claimButton.disabled = false;
        
    } catch (error) {
        console.error('Claim error:', error);
        showNotification(error.message || 'Failed to claim fees', 'error');
        
        const claimButton = document.querySelector('.claim-fees-btn');
        claimButton.innerHTML = '<i class="fas fa-hand-holding-usd"></i> Claim Fees';
        claimButton.disabled = false;
    }
}

// Notification System
function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    const messageElement = document.getElementById('notificationMessage');
    
    messageElement.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Utility Functions
function formatAddress(address) {
    return `${address.substring(0, 6)}...${address.substring(38)}`;
}

// Export functions to global scope
window.connectWallet = connectWallet;
window.disconnectWallet = disconnectWallet;
window.openTokenModal = openTokenModal;
window.closeTokenModal = closeTokenModal;
window.selectToken = selectToken;
window.swapTokens = swapTokens;
window.setMaxAmount = setMaxAmount;
window.executeSwap = executeSwap;
window.sendGM = sendGM;
window.claimFees = claimFees;
window.handleFromAmountChange = handleFromAmountChange;
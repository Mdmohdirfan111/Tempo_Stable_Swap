// Wallet Connection Management
let provider, signer, userAddress;

// Tempo Testnet Chain ID: 42431
const TEMPO_CHAIN_ID = '0xA5CF'; // 42431 in hex

const TEMPO_NETWORK = {
    chainId: TEMPO_CHAIN_ID,
    chainName: 'Tempo Testnet (Moderato)',
    nativeCurrency: {
        name: 'USD',
        symbol: 'USD',
        decimals: 18
    },
    rpcUrls: ['https://rpc.moderato.tempo.xyz'],
    blockExplorerUrls: ['https://explore.tempo.xyz']
};

// Connect Wallet Function
async function connectWallet() {
    try {
        if (!window.ethereum) {
            throw new Error('MetaMask not installed! Please install MetaMask.');
        }

        // Request account access
        const accounts = await window.ethereum.request({ 
            method: 'eth_requestAccounts' 
        });
        
        userAddress = accounts[0];
        provider = new ethers.providers.Web3Provider(window.ethereum);
        signer = provider.getSigner();

        // Check and switch network
        await ensureCorrectNetwork();

        // Update UI
        updateWalletButton();
        
        // Load user balances
        await loadUserBalances();
        
        return userAddress;
    } catch (error) {
        console.error('Error connecting wallet:', error);
        showNotification(error.message, 'error');
        throw error;
    }
}

// Ensure we're on Tempo Testnet
async function ensureCorrectNetwork() {
    try {
        const chainId = await window.ethereum.request({ 
            method: 'eth_chainId' 
        });
        
        if (chainId !== TEMPO_CHAIN_ID) {
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: TEMPO_CHAIN_ID }],
                });
            } catch (switchError) {
                // Chain not added to MetaMask
                if (switchError.code === 4902) {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [TEMPO_NETWORK],
                    });
                } else {
                    throw switchError;
                }
            }
        }
    } catch (error) {
        console.error('Network switch error:', error);
        showNotification('Please switch to Tempo Testnet manually', 'warning');
    }
}

// Disconnect Wallet
function disconnectWallet() {
    userAddress = null;
    provider = null;
    signer = null;
    updateWalletButton();
    clearBalances();
}

// Update Wallet Button UI
function updateWalletButton() {
    const connectBtn = document.getElementById('connectWallet');
    if (userAddress) {
        const shortAddress = `${userAddress.substring(0, 6)}...${userAddress.substring(38)}`;
        connectBtn.innerHTML = `
            <span>🔗 ${shortAddress}</span>
            <span class="disconnect-btn" onclick="disconnectWallet()">❌</span>
        `;
        connectBtn.classList.add('connected');
    } else {
        connectBtn.innerHTML = '🔌 Connect Wallet';
        connectBtn.classList.remove('connected');
    }
}

// Load User Balances for all tokens
async function loadUserBalances() {
    if (!signer || !userAddress) return;
    
    try {
        for (const token of TOKENS) {
            const contract = new ethers.Contract(token.address, ERC20_ABI, provider);
            const balance = await contract.balanceOf(userAddress);
            const formattedBalance = ethers.utils.formatUnits(balance, token.decimals);
            
            // Update UI
            const balanceElement = document.getElementById(`balance-${token.symbol}`);
            if (balanceElement) {
                balanceElement.textContent = parseFloat(formattedBalance).toFixed(4);
            }
        }
    } catch (error) {
        console.error('Error loading balances:', error);
    }
}

// Clear Balances on Disconnect
function clearBalances() {
    for (const token of TOKENS) {
        const balanceElement = document.getElementById(`balance-${token.symbol}`);
        if (balanceElement) {
            balanceElement.textContent = '0.0000';
        }
    }
}

// Check if wallet is connected
function isWalletConnected() {
    return !!userAddress;
}

// Get Signer
function getSigner() {
    return signer;
}

// Get User Address
function getUserAddress() {
    return userAddress;
}

// Minimal ERC20 ABI for balance checking
const ERC20_ABI = [
    {
        "constant": true,
        "inputs": [{"name": "_owner", "type": "address"}],
        "name": "balanceOf",
        "outputs": [{"name": "balance", "type": "uint256"}],
        "type": "function"
    }
];
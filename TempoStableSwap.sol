// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract TempoStableSwap {
    address public owner;
    uint256 public constant SWAP_FEE = 10; // 0.01% (1 = 0.01% since 10000 = 100%)
    uint256 public accumulatedFees;
    
    // Token addresses - with proper checksum (first letter capital after 0x)
    address public constant PATH_USD = 0x20C0000000000000000000000000000000000000;
    address public constant ALPHA_USD = 0x20C0000000000000000000000000000000000001;
    address public constant BETA_USD = 0x20C0000000000000000000000000000000000002;
    address public constant THETA_USD = 0x20C0000000000000000000000000000000000003;
    
    mapping(address => bool) public isStableToken;
    address[] public stableTokens;
    
    // Events
    event Swapped(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee
    );
    
    event FeesClaimed(address indexed owner, uint256 amount);
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call");
        _;
    }
    
    modifier validToken(address token) {
        require(isStableToken[token], "Invalid token");
        _;
    }
    
    constructor() {
        owner = msg.sender;
        
        // Register stable tokens
        stableTokens = [PATH_USD, ALPHA_USD, BETA_USD, THETA_USD];
        
        for(uint i = 0; i < stableTokens.length; i++) {
            isStableToken[stableTokens[i]] = true;
        }
    }
    
    // Swap function - 1:1 ratio with 0.01% fee
    function swap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) external validToken(tokenIn) validToken(tokenOut) returns (uint256) {
        require(tokenIn != tokenOut, "Cannot swap same token");
        require(amountIn > 0, "Amount must be greater than 0");
        
        // Calculate fee (0.01%)
        uint256 fee = (amountIn * SWAP_FEE) / 10000;
        uint256 amountOut = amountIn - fee;
        
        // Transfer tokens from user to contract
        IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);
        
        // Transfer swapped tokens to user
        IERC20(tokenOut).transfer(msg.sender, amountOut);
        
        // Accumulate fees
        accumulatedFees += fee;
        
        emit Swapped(msg.sender, tokenIn, tokenOut, amountIn, amountOut, fee);
        
        return amountOut;
    }
    
    // Claim accumulated fees (only owner)
    function claimFees() external onlyOwner {
        require(accumulatedFees > 0, "No fees to claim");
        
        uint256 amount = accumulatedFees;
        accumulatedFees = 0;
        
        // Transfer fees to owner (using PATH_USD as base)
        IERC20(PATH_USD).transfer(owner, amount);
        
        emit FeesClaimed(owner, amount);
    }
    
    // Get swap quote
    function getQuote(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) external view validToken(tokenIn) validToken(tokenOut) returns (uint256) {
        if (tokenIn == tokenOut) return amountIn;
        
        uint256 fee = (amountIn * SWAP_FEE) / 10000;
        return amountIn - fee;
    }
    
    // Get contract balance of a token
    function getTokenBalance(address token) external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }
}

// Minimal ERC20 interface
interface IERC20 {
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
    function transfer(address recipient, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
}
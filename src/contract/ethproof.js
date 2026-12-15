import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
} from "ethers";

import abi from "./abi.json";

import {
  ETHPROOF_ADDRESS,
  ETHPROOF_CHAIN_ID,
} from "./config";

// Public Sepolia RPC: allows verification without MetaMask.
const SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";

function createContract(providerOrSigner) {
  return new Contract(ETHPROOF_ADDRESS, abi, providerOrSigner);
}

// Public read-only connection. Does not request wallet access.
export async function readEthProof() {
  const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== ETHPROOF_CHAIN_ID) {
    throw new Error("The public RPC is not connected to Ethereum Sepolia.");
  }

  return {
    provider,
    contract: createContract(provider),
  };
}

// Connected wallet connection for issuer and owner operations.
export async function connectEthProof() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }

  const targetChainId = `0x${ETHPROOF_CHAIN_ID.toString(16)}`;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetChainId }],
    });
  } catch (error) {
    // Add Sepolia if it is not already configured in MetaMask.
    if (error.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: targetChainId,
          chainName: "Ethereum Sepolia",
          nativeCurrency: {
            name: "Sepolia Ether",
            symbol: "ETH",
            decimals: 18,
          },
          rpcUrls: [SEPOLIA_RPC_URL],
          blockExplorerUrls: ["https://sepolia.etherscan.io"],
        }],
      });
    } else {
      throw error;
    }
  }

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();

  if (Number(network.chainId) !== ETHPROOF_CHAIN_ID) {
    throw new Error("Please switch MetaMask to Ethereum Sepolia.");
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const contract = createContract(signer);

  const [owner, authorized] = await Promise.all([
    contract.owner(),
    contract.authorizedIssuers(address),
  ]);

  const isOwner = owner.toLowerCase() === address.toLowerCase();

  return {
    provider,
    signer,
    contract,
    address,
    owner,
    authorized,
    isOwner,
  };
}

// Issue a credential on Ethereum Sepolia.
export async function issueEthProofCredential(
  builder,
  credentialType,
  evidenceHash
) {
  const connection = await connectEthProof();

  if (!connection.authorized) {
    throw new Error("This wallet is not an authorized issuer.");
  }

  if (!/^0x[a-fA-F0-9]{40}$/.test(builder)) {
    throw new Error("Enter a valid builder wallet address.");
  }

  if (!credentialType.trim()) {
    throw new Error("Credential type cannot be empty.");
  }

  if (!/^0x[a-fA-F0-9]{64}$/.test(evidenceHash)) {
    throw new Error("Evidence hash must be a valid bytes32 hash.");
  }

  const tx = await connection.contract.issueCredential(
    builder,
    credentialType,
    evidenceHash
  );

  const receipt = await tx.wait();

  return {
    transactionHash: tx.hash,
    receipt,
  };
}

// Revoke an existing credential.
export async function revokeEthProofCredential(credentialId) {
  const connection = await connectEthProof();

  if (!connection.authorized && !connection.isOwner) {
    throw new Error("This wallet cannot revoke credentials.");
  }

  const id = BigInt(credentialId);

  if (id <= 0n) {
    throw new Error("Enter a valid credential ID.");
  }

  const credential = await connection.contract.verifyCredential(id);

  if (credential[0] === "0x0000000000000000000000000000000000000000") {
    throw new Error("Credential does not exist.");
  }

  if (!connection.isOwner &&
      credential[1].toLowerCase() !== connection.address.toLowerCase()) {
    throw new Error("Only the owner or original issuer can revoke this credential.");
  }

  if (credential[5]) {
    throw new Error("This credential is already revoked.");
  }

  const tx = await connection.contract.revokeCredential(id);
  const receipt = await tx.wait();

  return {
    transactionHash: tx.hash,
    receipt,
  };
}

// Owner-only issuer authorization management.
export async function setEthProofIssuer(issuerAddress, authorized) {
  const connection = await connectEthProof();

  if (!connection.isOwner) {
    throw new Error("Only the contract owner can manage issuers.");
  }

  if (!/^0x[a-fA-F0-9]{40}$/.test(issuerAddress)) {
    throw new Error("Enter a valid issuer wallet address.");
  }

  const tx = await connection.contract.setIssuer(
    issuerAddress,
    authorized
  );

  const receipt = await tx.wait();

  return {
    transactionHash: tx.hash,
    receipt,
  };
}

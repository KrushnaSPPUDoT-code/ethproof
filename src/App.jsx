import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import './App.css';
import {
  connectEthProof,
  readEthProof,
  issueEthProofCredential,
  revokeEthProofCredential,
  setEthProofIssuer,
} from './contract/ethproof';

const CONTRACT_ADDRESS = '0x1e6Bb2917698870D35134785A0f6E0149a59Ea84';

export default function App() {
  const [wallet, setWallet] = useState('');
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState('Overview');
  const [chainInfo, setChainInfo] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [credentialId, setCredentialId] = useState('1');
  const [credential, setCredential] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [builderAddress, setBuilderAddress] = useState('');
  const [credentialType, setCredentialType] = useState('Hackathon Builder');
  const [evidenceText, setEvidenceText] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [issuedResult, setIssuedResult] = useState(null);
  const [dashboardCredentials, setDashboardCredentials] = useState([]);
  const [issuerAddress, setIssuerAddress] = useState('');
  const [issuerAuthorized, setIssuerAuthorized] = useState(true);
  const [managementLoading, setManagementLoading] = useState(false);
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [evidenceMatch, setEvidenceMatch] = useState(null);

  const [publicCredentialId] = useState(
    () => new URLSearchParams(window.location.search).get('credential')
  );
  const [publicCredential, setPublicCredential] = useState(null);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicError, setPublicError] = useState('');

  useEffect(() => {
    if (!publicCredentialId) return;
    let active = true;

    async function loadPublicCredential() {
      setPublicLoading(true);
      try {
        if (!/^\d+$/.test(publicCredentialId) || BigInt(publicCredentialId) < 1n) {
          throw new Error('Invalid credential ID in this link.');
        }

        const { contract } = await readEthProof();
        const id = BigInt(publicCredentialId);
        const nextId = await contract.nextCredentialId();

        if (id >= nextId) {
          throw new Error(`Credential #${id} has not been issued.`);
        }

        const r = await contract.verifyCredential(id);
        if (active) {
          setPublicCredential({
            id: id.toString(),
            builder: r.builder ?? r[0],
            issuer: r.issuer ?? r[1],
            evidenceHash: r.evidenceHash ?? r[2],
            credentialType: r.credentialType ?? r[3],
            timestamp: (r.issuedAt ?? r[4]).toString(),
            revoked: r.revoked ?? r[5],
            valid: r.valid ?? r[6],
          });
        }
      } catch (error) {
        if (active) {
          setPublicError(error?.shortMessage || error?.reason || error?.message || 'Verification failed.');
        }
      } finally {
        if (active) setPublicLoading(false);
      }
    }

    loadPublicCredential();
    return () => { active = false; };
  }, [publicCredentialId]);


  async function connectWallet() {
    setConnecting(true);
    setMessage('');

    try {
      const result = await connectEthProof();

      setWallet(result.address);
      setChainInfo({
        owner: result.owner,
        authorized: result.authorized,
        isOwner: result.isOwner,
      });

      setMessage(
        result.isOwner
          ? 'Connected to Sepolia. This wallet is the contract owner.'
          : result.authorized
            ? 'Connected to Sepolia. This wallet is an authorized issuer.'
            : 'Connected to Sepolia. This wallet can verify credentials but is not an issuer.'
      );
    } catch (error) {
      setMessage(error?.shortMessage || error?.message || 'Could not connect to EthProof.');
    } finally {
      setConnecting(false);
    }
  }

  async function verifyOnChain(event) {
    event.preventDefault();
    setVerifying(true);
    setCredential(null);
    setMessage('');

    try {
      if (!/^\d+$/.test(credentialId.trim())) {
        throw new Error('Enter a valid numeric credential ID.');
      }

      const { contract } = await readEthProof();
      const id = BigInt(credentialId);
      const nextId = await contract.nextCredentialId();

      if (id < 1n || id >= nextId) {
        throw new Error(`Credential #${id} has not been issued on-chain.`);
      }

      const result = await contract.verifyCredential(id);

      const builder = result.builder ?? result[0];
      const issuer = result.issuer ?? result[1];
      const evidenceHash = result.evidenceHash ?? result[2];
      const credentialType = result.credentialType ?? result[3];
      const timestamp = result.issuedAt ?? result[4];
      const revoked = result.revoked ?? result[5];
      const valid = result.valid ?? result[6];

      setCredential({
        id: credentialId,
        builder,
        issuer,
        evidenceHash,
        credentialType,
        timestamp: timestamp.toString(),
        revoked,
        valid,
      });
    } catch (error) {
      setMessage(
        error?.shortMessage ||
        error?.reason ||
        error?.message ||
        'Credential verification failed.'
      );
    } finally {
      setVerifying(false);
    }
  }

    async function handleIssueCredential(event) {
    event.preventDefault();
    setIssuing(true);
    setIssuedResult(null);
    setMessage('');

    try {
      if (!evidenceText.trim()) {
        throw new Error('Enter evidence details before issuing.');
      }

      const encoded = new TextEncoder().encode(evidenceText.trim());
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const evidenceHash =
        '0x' + hashArray.map((byte) => byte.toString(16).padStart(2, '0')).join('');

      const result = await issueEthProofCredential(
        builderAddress.trim(),
        credentialType,
        evidenceHash
      );

      setIssuedResult({
        transactionHash: result.transactionHash,
        evidenceHash,
      });

      setMessage('Credential successfully issued on Ethereum Sepolia!');
      setEvidenceText('');
    } catch (error) {
      setMessage(
        error?.shortMessage ||
        error?.reason ||
        error?.message ||
        'Credential issuance failed.'
      );
    } finally {
      setIssuing(false);
    }
  }


  async function handleRevokeCredential() {
    if (!credential) {
      setMessage('Verify a credential before attempting revocation.');
      return;
    }

    if (!window.confirm(`Permanently revoke Credential #${credential.id}? This action cannot be undone.`)) {
      return;
    }

    setManagementLoading(true);
    setMessage('');

    try {
      const result = await revokeEthProofCredential(credential.id);
      setMessage(`Credential #${credential.id} revoked successfully. Transaction: ${result.transactionHash}`);
      await verifyCredentialById(credential.id);
      await loadCredentialDashboard();
    } catch (error) {
      setMessage(error?.shortMessage || error?.reason || error?.message || 'Credential revocation failed.');
    } finally {
      setManagementLoading(false);
    }
  }

  async function verifyCredentialById(id) {
    const { contract } = await readEthProof();
    const result = await contract.verifyCredential(BigInt(id));

    setCredential({
      id: String(id),
      builder: result.builder ?? result[0],
      issuer: result.issuer ?? result[1],
      evidenceHash: result.evidenceHash ?? result[2],
      credentialType: result.credentialType ?? result[3],
      timestamp: (result.issuedAt ?? result[4]).toString(),
      revoked: result.revoked ?? result[5],
      valid: result.valid ?? result[6],
    });
  }

  async function handleIssuerUpdate(event) {
    event.preventDefault();
    setManagementLoading(true);
    setMessage('');

    try {
      const result = await setEthProofIssuer(issuerAddress.trim(), issuerAuthorized);
      setMessage(`Issuer permissions updated. Transaction: ${result.transactionHash}`);
      setIssuerAddress('');
      await connectWallet();
    } catch (error) {
      setMessage(error?.shortMessage || error?.reason || error?.message || 'Issuer update failed.');
    } finally {
      setManagementLoading(false);
    }
  }

  async function handleEvidenceFile(event) {
    const file = event.target.files?.[0];
    setEvidenceFile(file || null);
    setEvidenceMatch(null);

    if (!file || !credential) return;

    try {
      const bytes = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hash = '0x' + hashArray.map(byte => byte.toString(16).padStart(2, '0')).join('');
      setEvidenceMatch({
        hash,
        matches: hash.toLowerCase() === credential.evidenceHash.toLowerCase(),
      });
    } catch (error) {
      setMessage(error?.message || 'Could not hash the selected evidence file.');
    }
  }

  async function loadCredentialDashboard() {
    setManagementLoading(true);
    setMessage('');

    try {
      const { contract } = await readEthProof();
      const nextId = await contract.nextCredentialId();
      const records = [];

      for (let id = 1n; id < nextId; id++) {
        const result = await contract.verifyCredential(id);
        records.push({
          id: id.toString(),
          builder: result.builder ?? result[0],
          issuer: result.issuer ?? result[1],
          evidenceHash: result.evidenceHash ?? result[2],
          credentialType: result.credentialType ?? result[3],
          timestamp: (result.issuedAt ?? result[4]).toString(),
          revoked: result.revoked ?? result[5],
          valid: result.valid ?? result[6],
        });
      }

      setDashboardCredentials(records.reverse());
      setMessage(`Loaded ${records.length} on-chain credential(s).`);
    } catch (error) {
      setMessage(error?.shortMessage || error?.reason || error?.message || 'Could not load credentials.');
    } finally {
      setManagementLoading(false);
    }
  }

 const credentials = [

    { icon: '✦', category: 'COMMUNITY', title: 'Hackathon Builder', desc: 'Recognize participation and shipped projects.', color: 'violet' },
    { icon: '⌘', category: 'DEVELOPMENT', title: 'Open Source Contributor', desc: 'Celebrate contributions to public repositories.', color: 'blue' },
    { icon: '⬡', category: 'WEB3 SKILLS', title: 'Ethereum Explorer', desc: 'Showcase your journey building on Ethereum.', color: 'pink' }
  ];


  if (publicCredentialId) {
    const url = window.location.href;

    return (
      <main style={{ minHeight: '100vh', padding: 32, background: '#f7f7fb' }}>
        <section className="stat-card" style={{ maxWidth: 760, margin: '30px auto', padding: 28, overflowWrap: 'anywhere' }}>
          <h1>◆ ethproof.</h1>
          <span className="status-tag">SEPOLIA TESTNET</span>
          <h2>Public credential verification</h2>
          <p>Verify this achievement directly against Ethereum Sepolia. No wallet connection required.</p>

          {publicLoading && <p>Checking blockchain…</p>}
          {publicError && <div className="notice">{publicError}</div>}

          {publicCredential && (
            <>
              <div style={{ padding: 20, border: '1px solid #dedee8', borderRadius: 12 }}>
                <small>CREDENTIAL #{publicCredential.id}</small>
                <h2>{publicCredential.credentialType}</h2>
                <h3 style={{ color: publicCredential.valid ? 'green' : 'crimson' }}>
                  {publicCredential.revoked ? 'REVOKED' : publicCredential.valid ? 'VALID ON-CHAIN' : 'NOT VALID'}
                </h3>
                <p><strong>Builder:</strong> {publicCredential.builder}</p>
                <p><strong>Issuer:</strong> {publicCredential.issuer}</p>
                <p><strong>Issued:</strong> {new Date(Number(publicCredential.timestamp) * 1000).toLocaleString()}</p>
                <p><strong>Evidence hash:</strong> {publicCredential.evidenceHash}</p>
              </div>

              <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center', marginTop: 24 }}>
                <QRCodeSVG value={url} size={180} level="H" includeMargin />
                <div>
                  <h3>Share verification</h3>
                  <p>Scan this QR code or copy the link.</p>
                  <button className="primary-button" onClick={() => {
                    navigator.clipboard.writeText(url).catch(() => window.prompt('Copy link:', url));
                  }}>
                    Copy verification link
                  </button>
                </div>
              </div>
            </>
          )}

          <p>
            <a href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
              View contract on Etherscan ↗
            </a>
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">⟠</span> EthProof</div>
        <div className="side-label">WORKSPACE</div>
        {[
          { name: 'Overview', icon: '⌂' },
          { name: 'Credentials', icon: '✧' },
          { name: 'Issue Credential', icon: '＋' },
          { name: 'Verify Credential', icon: '◈' },
          { name: 'Manage Issuers', icon: '♙' },
          { name: 'Evidence Verification', icon: '✓' },
          { name: 'Share & QR', icon: '▦' },
        ].map((item) => (
          <button
            key={item.name}
            className={`nav-item ${tab === item.name ? 'selected' : ''}`}
            onClick={() => setTab(item.name)}
          >
          {item.name === 'Overview' && (
            <span className="nav-icon nav-icon-overview">
              {item.icon}
             </span>
)}
<span>{item.name}</span>
          </button>
        ))}
        <div className="sidebar-bottom">
          <div className="wallet-status">
            <span className="online-dot"></span>
            <span>Connected to<br/>Sepolia Testnet</span>
            <span>↗</span>
          </div>
          <div className="wallet-address">
            {wallet ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : 'Connect your wallet'}
            {wallet && <button onClick={() => navigator.clipboard.writeText(wallet)}>▢</button>}
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> {tab}</div>
          <button className="connect-button" onClick={connectWallet} disabled={connecting}>
            <span>◈</span>{' '}
            {connecting ? 'Connecting…' : wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-4)}` : 'Connect wallet'}
          </button>
        </header>

        {message && (
          <div className="notice">
            {message}
            <button onClick={() => setMessage('')}>×</button>
          </div>
        )}

        {tab === "Overview" && (<>
        <section className="hero">
          <div className="hero-text">
            <div className="eyebrow"><span>✦</span> YOUR WEB3 IDENTITY</div>
            <h1>Welcome to <span>EthProof</span></h1>
            <p>Issue, verify and manage credentials on the blockchain with complete transparency and security.</p>
            <button className="primary-button" onClick={() => setTab('Credentials')}>Explore Features <span>→</span></button>
          </div>
          <div className="hero-art">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
            <div className="core">◆</div>
            <div className="floating-card"><span className="shield">✓</span><div><strong>Verifiable identity</strong><small>Built for Web3 builders</small></div></div>
            <div className="spark spark-one">✦</div><div className="spark spark-two">✧</div>
          </div>
        </section>

        <section className="section-heading">
          <div>
            <h2>{tab === 'Overview' ? 'Your reputation, at a glance' : tab}</h2>
            <p>Achievements designed to follow you across the ecosystem.</p>
          </div>
          <span className="status-tag">SEPOLIA TESTNET</span>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span className="stat-icon purple">▤</span>
            <strong>{dashboardCredentials.length}</strong>
            <small>Total Credentials</small>
          </div>
          <div className="stat-card">
            <span className="stat-icon green">✓</span>
            <strong>{dashboardCredentials.length ? Math.round(dashboardCredentials.filter(c => c.valid && !c.revoked).length / dashboardCredentials.length * 100) + '%' : '—'}</strong>
            <small>Verification Rate</small>
          </div>
          <div className="stat-card">
            <span className="stat-icon blue">♟</span>
            <strong>{chainInfo?.isOwner || chainInfo?.authorized ? '1' : '—'}</strong>
            <small>Connected Authorized Issuer</small>
          </div>
          <div className="stat-card">
            <span className="stat-icon violet">⬡</span>
            <strong className="stat-word">On-Chain</strong>
            <small>Ethereum · Tamper-Proof</small>
          </div>
        </section>

        {chainInfo && (
          <section className="section-heading" style={{ marginTop: 24 }}>
            <div>
              <h2>Live issuer status</h2>
              <p>
                {chainInfo.isOwner
                  ? 'Connected wallet is the contract owner.'
                  : chainInfo.authorized
                    ? 'Connected wallet is an authorized issuer.'
                    : 'Connected wallet is read-only for credential issuance.'}
              </p>
              <p style={{ overflowWrap: 'anywhere' }}>Owner: {chainInfo.owner}</p>
            </div>
            <span className="status-tag">
              {chainInfo.isOwner || chainInfo.authorized ? 'ISSUER ACCESS' : 'VIEW ACCESS'}
            </span>
          </section>
        )}
                </>)}

        {tab === "Issue Credential" && (<>
        <section className="section-heading credentials-heading">
          <div>
            <h2><span className="heading-icon">✧</span> Issue a Credential</h2>
            <p>Register a verifiable builder achievement on Ethereum Sepolia.</p>
          </div>
          <span className="status-tag">ISSUER ONLY</span>
        </section>

        <section className="stat-card" style={{ marginBottom: 24 }}>
          <form onSubmit={handleIssueCredential}>
            <label htmlFor="builderAddress">Builder wallet address</label>
            <input
              id="builderAddress"
              value={builderAddress}
              onChange={(event) => setBuilderAddress(event.target.value)}
              placeholder="0x..."
              required
              style={{ width: '100%', marginTop: 10, marginBottom: 16, padding: 12, borderRadius: 8, border: '1px solid #d5d5df' }}
            />

            <label htmlFor="credentialType">Credential type</label>
            <select
              id="credentialType"
              value={credentialType}
              onChange={(event) => setCredentialType(event.target.value)}
              style={{ width: '100%', marginTop: 10, marginBottom: 16, padding: 12, borderRadius: 8, border: '1px solid #d5d5df' }}
            >
              <option>Hackathon Builder</option>
              <option>Open Source Contributor</option>
              <option>Smart Contract Developer</option>
              <option>Web3 Community Contributor</option>
            </select>

            <label htmlFor="evidenceText">Evidence description</label>
            <textarea
              id="evidenceText"
              value={evidenceText}
              onChange={(event) => setEvidenceText(event.target.value)}
              placeholder="Describe the achievement being verified..."
              required
              rows="3"
              style={{ width: '100%', marginTop: 10, marginBottom: 16, padding: 12, borderRadius: 8, border: '1px solid #d5d5df' }}
            />

            <button
              className="primary-button"
              type="submit"
              disabled={issuing || !wallet || !chainInfo?.authorized}
            >
              {issuing ? 'Issuing…' : 'Issue credential ↗'}
            </button>

            {!wallet && <p>Connect your authorized issuer wallet first.</p>}
            {wallet && !chainInfo?.authorized && <p>This wallet is not authorized to issue credentials.</p>}
          </form>

          {issuedResult && (
            <div style={{ marginTop: 20, overflowWrap: 'anywhere' }}>
              <h3>Credential issued successfully!</h3>
              <p><strong>Evidence hash:</strong> {issuedResult.evidenceHash}</p>
              <p><strong>Transaction:</strong> {issuedResult.transactionHash}</p>
              <a
                href={`https://sepolia.etherscan.io/tx/${issuedResult.transactionHash}`}
                target="_blank"
                rel="noreferrer"
              >
                View transaction on Etherscan ↗
              </a>
            </div>
          )}
        </section>
        </>)}

        {tab === "Verify Credential" && (<>
        <section className="section-heading credentials-heading">
          <div>
            <h2><span className="heading-icon">✧</span> On-chain credential lookup</h2>
            <p>Enter a credential ID to read its verification result from the deployed contract.</p>
          </div>
          <a
            className="link-button"
            href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noreferrer"
          >
            View contract ↗
          </a>
        </section>

        <section className="stat-card" style={{ marginBottom: 24 }}>
          <form onSubmit={verifyOnChain}>
            <label htmlFor="credentialId">Credential ID</label>
            <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
              <input
                id="credentialId"
                type="number"
                min="1"
                step="1"
                value={credentialId}
                onChange={(event) => setCredentialId(event.target.value)}
                placeholder="Enter credential ID"
                required
                style={{ flex: '1 1 180px', minWidth: 0, padding: 12, borderRadius: 8, border: '1px solid #d5d5df' }}
              />
              <button className="primary-button" type="submit" disabled={verifying}>
                {verifying ? 'Verifying…' : 'Verify on-chain ↗'}
              </button>
            </div>
          </form>

          {credential && (
            <div style={{ marginTop: 20, overflowWrap: 'anywhere' }}>
              <h3>Credential #{credential.id}</h3>
              <p><strong>Validity:</strong> {credential.valid ? 'Valid' : 'Not valid'}</p>
              <p><strong>Revoked:</strong> {credential.revoked ? 'Yes' : 'No'}</p>
              <p><strong>Type:</strong> {credential.credentialType}</p>
              <p><strong>Builder:</strong> {credential.builder}</p>
              <p><strong>Issuer:</strong> {credential.issuer}</p>
              <p><strong>Evidence hash:</strong> {credential.evidenceHash}</p>
              <p><strong>Timestamp:</strong> {credential.timestamp}</p>
              <a
                href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noreferrer"
              >
                Inspect contract on Etherscan ↗
              </a>
            </div>
          )}
        </section>

        </>)}

        {tab === "Credentials" && (<>
        <section className="section-heading credentials-heading">
          <div>
            <h2><span className="heading-icon">✧</span> Credential management</h2>
            <p>Explore and manage credentials recorded on Ethereum Sepolia.</p>
          </div>
          <button
            className="primary-button"
            onClick={loadCredentialDashboard}
            disabled={managementLoading}
          >
            {managementLoading ? 'Loading…' : 'Load on-chain records ↻'}
          </button>
        </section>

        <section className="stat-card" style={{ marginBottom: 24 }}>
          <h3>On-chain credential dashboard</h3>
          <p>{dashboardCredentials.length} credential(s) loaded from the deployed contract.</p>

          {dashboardCredentials.length === 0 ? (
            <p>Click "Load on-chain records" to view issued credentials.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {dashboardCredentials.map((item) => (
                <article
                  key={item.id}
                  style={{
                    padding: 16,
                    border: '1px solid #dedee8',
                    borderRadius: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ overflowWrap: 'anywhere' }}>
                    <strong>Credential #{item.id} · {item.credentialType}</strong>
                    <p>Builder: {item.builder}</p>
                    <p>Status: {item.revoked ? 'Revoked' : item.valid ? 'Valid' : 'Invalid'}</p>
                  </div>
                  <button
                    className="link-button"
                    onClick={() => {
                      setCredentialId(item.id);
                      verifyCredentialById(item.id).catch((error) =>
                        setMessage(error?.message || 'Could not open credential.')
                      );
                    }}
                  >
                    View details ↗
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {credential && (
          <section className="stat-card" style={{ marginBottom: 24 }}>
            <h3>Manage Credential #{credential.id}</h3>
            <p><strong>Current status:</strong> {credential.revoked ? 'Revoked' : credential.valid ? 'Valid' : 'Invalid'}</p>


            {!credential.revoked &&
              (chainInfo?.isOwner || wallet.toLowerCase() === credential.issuer.toLowerCase()) && (
                <button
                  className="primary-button"
                  onClick={handleRevokeCredential}
                  disabled={managementLoading}
                  style={{ marginTop: 12 }}
                >
                  {managementLoading ? 'Processing…' : 'Revoke credential'}
                </button>
              )}

          </section>
        )}

        </>)}

        {tab === "Manage Issuers" && chainInfo?.isOwner && (
          <>
            <section className="section-heading credentials-heading">
              <div>
                <h2><span className="heading-icon">✧</span> Issuer management</h2>
                <p>Authorize or remove wallets permitted to issue credentials.</p>
              </div>
              <span className="status-tag">OWNER ONLY</span>
            </section>

            <section className="stat-card" style={{ marginBottom: 24 }}>
              <form onSubmit={handleIssuerUpdate}>
                <label htmlFor="issuerAddress">Issuer wallet address</label>
                <input
                  id="issuerAddress"
                  value={issuerAddress}
                  onChange={(event) => setIssuerAddress(event.target.value)}
                  placeholder="0x..."
                  required
                  style={{
                    width: '100%',
                    marginTop: 10,
                    marginBottom: 16,
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #d5d5df',
                  }}
                />

                <label htmlFor="issuerAuthorized">Permission</label>
                <select
                  id="issuerAuthorized"
                  value={issuerAuthorized ? 'true' : 'false'}
                  onChange={(event) => setIssuerAuthorized(event.target.value === 'true')}
                  style={{
                    width: '100%',
                    marginTop: 10,
                    marginBottom: 16,
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #d5d5df',
                  }}
                >
                  <option value="true">Authorize issuer</option>
                  <option value="false">Remove issuer authorization</option>
                </select>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={managementLoading || !wallet || !chainInfo?.isOwner}
                >
                  {managementLoading ? 'Updating…' : 'Update issuer permissions ↗'}
                </button>
              </form>
            </section>
          </>
        )}

        {tab === "Overview" && (<>
        <section className="section-heading credentials-heading">
          <div>
            <h2><span className="heading-icon">✦</span> Quick Access</h2>
            <p>Access all your credential tools in one place.</p>
          </div>
        </section>

        <section className="feature-grid">
          {[
  { name: 'Credentials', icon: '✧', desc: 'View and manage on-chain achievements.', tone: 'violet' },
  { name: 'Issue Credential', icon: '＋', desc: 'Issue a verifiable achievement to a builder.', tone: 'blue' },
  { name: 'Verify Credential', icon: '◈', desc: 'Verify credentials directly on Ethereum.', tone: 'pink' },
  { name: 'Manage Issuers', icon: '♙', desc: 'Control authorized credential issuers.', tone: 'gold' },
  { name: 'Evidence Verification', icon: '✓', desc: 'Compare evidence files using SHA-256.', tone: 'green' },
  { name: 'Share & QR', icon: '▦', desc: 'Create public verification links and QR codes.', tone: 'cyan' },
].map((feature) => (
            <button
              type="button"
              className="feature-card"
              key={feature.name}
              onClick={() => setTab(feature.name)}
            >
              <span className={`feature-icon ${feature.tone}`}>{feature.icon}</span>
              <strong>{feature.name}</strong>
              <p>{feature.desc}</p>
              <span className="feature-arrow">Explore ↗</span>
            </button>
          ))}
        </section>

        <section className="activity-promo">
          <div className="activity-panel">
            <h2>⚡ Recent Activity</h2>
            {dashboardCredentials.length > 0 ? (
              dashboardCredentials.slice(0, 3).map(item => (
                <div className="activity-item" key={item.id}>
                  <span className="activity-dot"></span>
                  <span>Credential #{item.id} · {item.credentialType}</span>
                  <small>{item.revoked ? 'Revoked' : item.valid ? 'Valid' : 'Invalid'}</small>
                </div>
              ))
            ) : (
              <p>Load on-chain records from the Credentials section to see recent activity.</p>
            )}
            <button className="link-button" onClick={() => setTab('Credentials')}>View All →</button>
          </div>
          <div className="promo-panel">
            <div className="promo-art">◇<span>✓</span></div>
            <div>
              <h2>Blockchain-Powered. Future-Ready.</h2>
              <p>EthProof brings trust, transparency and security to digital credentials using Ethereum.</p>
              <button className="primary-button" onClick={() => setTab('Verify Credential')}>Learn More →</button>
            </div>
          </div>
        </section>

        <section className="section-heading credentials-heading">
          <div>
            <h2><span className="heading-icon">✧</span> Featured credentials</h2>
            <p>These three cards are illustrative examples, not on-chain credentials.</p>
          </div>
          <button className="link-button" onClick={() => setTab('Credentials')}>View all ↗</button>
        </section>

        {tab === 'Explore Builders' && <div className="notice">Builder discovery is planned for the next iteration.</div>}

        <section className="credential-grid">
          {credentials.map((c) => (
            <article className="credential-card" key={c.title}>
              <div className="credential-top"><div className={`credential-icon ${c.color}`}>{c.icon}</div><span className="demo-tag">DEMO</span></div>
              <div className="credential-category">{c.category}</div>
              <h3>{c.title}</h3><p>{c.desc}</p>
              <div className="credential-footer"><span>Example credential</span><span className="check-icon">✓</span></div>
            </article>
          ))}
        </section>

        </>)}

        {tab === "Manage Issuers" && !chainInfo?.isOwner && (
          <div className="notice">Connect the contract owner wallet on Sepolia to manage issuer permissions.</div>
        )}

        {tab === "Evidence Verification" && (
          <section className="stat-card">
            <h2>Evidence Verification</h2>
            <p>Compare an original evidence file against the SHA-256 hash recorded on Ethereum.</p>
            {credential ? (
              <>
                <h3>Credential #{credential.id} · {credential.credentialType}</h3>
                <p><strong>Recorded hash:</strong></p>
                <p style={{ overflowWrap: 'anywhere' }}>{credential.evidenceHash}</p>
                <label htmlFor="evidenceUpload">Choose original evidence file</label>
                <input id="evidenceUpload" type="file" onChange={handleEvidenceFile} style={{ display: 'block', marginTop: 12, maxWidth: '100%' }} />
                {evidenceFile && <p>Selected file: {evidenceFile.name}</p>}
                {evidenceMatch && (
                  <div style={{ marginTop: 16, overflowWrap: 'anywhere' }}>
                    <p><strong>File SHA-256:</strong> {evidenceMatch.hash}</p>
                    <p><strong>Result:</strong> {evidenceMatch.matches ? 'Evidence hash matches this credential.' : 'Evidence hash does not match this credential.'}</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <p>Select a credential first to verify its evidence file.</p>
                <button className="primary-button" onClick={() => setTab("Credentials")}>Choose a credential ↗</button>
              </>
            )}
          </section>
        )}

        {tab === "Share & QR" && (
          <section className="stat-card">
            <h2>Share & QR Verification</h2>
            <p>Share a public verification link. Anyone can check the credential without connecting a wallet.</p>
            {credential ? (
              <>
                <h3>Credential #{credential.id} · {credential.credentialType}</h3>
                <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap', marginTop: 20 }}>
                  <QRCodeSVG
                    value={`${window.location.origin}${window.location.pathname}?credential=${credential.id}`}
                    size={180}
                    level="H"
                    includeMargin
                  />
                  <div style={{ flex: '1 1 240px', overflowWrap: 'anywhere' }}>
                    <p><strong>Public verification link</strong></p>
                    <p>{`${window.location.origin}${window.location.pathname}?credential=${credential.id}`}</p>
                    <button className="primary-button" onClick={() => {
                      const url = `${window.location.origin}${window.location.pathname}?credential=${credential.id}`;
                      navigator.clipboard.writeText(url).catch(() => window.prompt('Copy link:', url));
                    }}>Copy verification link</button>
                  </div>
                </div>
                <p><small>Share this QR code or link after deploying the frontend to a public host.</small></p>
              </>
            ) : (
              <>
                <p>Select a credential first to generate its QR code and public link.</p>
                <button className="primary-button" onClick={() => setTab("Credentials")}>Choose a credential ↗</button>
              </>
            )}
          </section>
        )}

        <footer><strong>◆ ETHPROOF</strong><span>PORTABLE REPUTATION FOR BUILDERS</span><span>Prototype · Ethereum Sepolia</span></footer>
      </main>
    </div>
  );
}

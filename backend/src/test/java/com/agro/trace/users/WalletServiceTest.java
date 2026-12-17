package com.agro.trace.users;

import com.agro.trace.blockchain.BlockchainProperties;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.repository.UserRepository;
import com.agro.trace.users.service.WalletService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/**
 * Wallet linking and EIP-55 address validation.
 *
 * <p>The checksum test uses the canonical vectors from EIP-55 itself, so a
 * regression in the Keccak / nibble handling is caught here rather than by a
 * participant pasting a typo'd address.
 */
@ExtendWith(MockitoExtension.class)
class WalletServiceTest {

    /** The EIP-55 reference vectors — all eight are valid checksummed addresses. */
    private static final String[] VALID_CHECKSUMMED = {
            "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
            "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
            "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
            "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb",
            "0x52908400098527886E0F7030069857D2E4169EE7",
            "0x8617E340B3D01FA5F11F306F4090FD50E238070D",
            "0xde709f2102306220921060314715629080e2fb77",
            "0x27b1fdb04752bbc536007a920d24acb045561c26",
    };

    /** The same address with one character's case flipped — the checksum must catch it. */
    private static final String INVALID_CHECKSUM = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD";

    private static final String USER_UUID = "11111111-2222-3333-4444-555555555555";

    @Mock
    private UserRepository userRepository;

    @Mock
    private com.agro.trace.admin.service.SystemSettingsService systemSettings;

    private WalletService walletService;

    @BeforeEach
    void setUp() {
        BlockchainProperties properties = new BlockchainProperties();
        properties.setTargetNetwork("POLYGON_AMOY_TESTNET");
        properties.setEnabled(false);
        walletService = new WalletService(userRepository, properties, systemSettings);
    }

    private User givenUser(String walletAddress) {
        User user = new User();
        user.setUuid(USER_UUID);
        user.setWalletAddress(walletAddress);
        when(userRepository.findByUuid(USER_UUID)).thenReturn(Optional.of(user));
        lenient().when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        return user;
    }

    @Test
    void acceptsValidChecksummedAddresses() {
        User user = givenUser(null);

        for (String address : VALID_CHECKSUMMED) {
            var response = walletService.linkWallet(USER_UUID, address);
            assertEquals("WALLET", response.counterpartyMode());
            assertNotNull(response.walletAddress());
        }

        assertNotNull(user.getWalletAddress());
    }

    @Test
    void acceptsUpperCaseAddressWithoutChecksum() {
        givenUser(null);

        // All-upper-case carries no checksum, so it is accepted verbatim.
        var response = walletService.linkWallet(USER_UUID, VALID_CHECKSUMMED[0].toUpperCase());

        assertEquals("WALLET", response.counterpartyMode());
    }

    @Test
    void acceptsLowerCaseAddressWithoutChecksum() {
        givenUser(null);

        var response = walletService.linkWallet(USER_UUID, VALID_CHECKSUMMED[0].toLowerCase());

        assertEquals("WALLET", response.counterpartyMode());
        assertEquals(VALID_CHECKSUMMED[0].toLowerCase(), response.walletAddress());
    }

    @Test
    void rejectsAddressWithBrokenChecksum() {
        // The checksum is validated before the user is even looked up.
        BusinessException ex = assertThrows(BusinessException.class,
                () -> walletService.linkWallet(USER_UUID, INVALID_CHECKSUM));

        assertEquals("INVALID_WALLET_ADDRESS", ex.getErrorCode());
    }

    @Test
    void reportsRelayerFallbackWhenNoWalletIsLinked() {
        givenUser(null);

        var response = walletService.getWallet(USER_UUID);

        assertEquals("RELAYER_FALLBACK", response.counterpartyMode());
        assertNull(response.walletAddress());
    }

    @Test
    void unlinkRemovesTheWallet() {
        User user = givenUser(VALID_CHECKSUMMED[0]);

        var response = walletService.unlinkWallet(USER_UUID);

        assertEquals("RELAYER_FALLBACK", response.counterpartyMode());
        assertNull(user.getWalletAddress());
    }
}

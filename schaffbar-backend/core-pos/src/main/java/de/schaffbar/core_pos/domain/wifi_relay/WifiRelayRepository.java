package de.schaffbar.core_pos.domain.wifi_relay;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import de.schaffbar.core_pos.shared.id.IpAddress;

@Repository
interface WifiRelayRepository extends JpaRepository<WifiRelay, UUID> {

    Optional<WifiRelay> findByIpAddress(String ipAddress);

    default Optional<WifiRelay> findByIpAddress(IpAddress ipAddress) {
        return findByIpAddress(ipAddress.getValue());
    }

}

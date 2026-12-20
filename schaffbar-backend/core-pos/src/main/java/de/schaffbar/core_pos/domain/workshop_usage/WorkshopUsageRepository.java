package de.schaffbar.core_pos.domain.workshop_usage;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

@Repository
interface WorkshopUsageRepository extends JpaRepository<WorkshopUsage, UUID> {

    List<WorkshopUsage> findByCustomerIdAndExitTimeIsNull(UUID customerId);

    default Optional<WorkshopUsage> findByCustomerIdAndExitTimeIsNull(CustomerId customerId) {
        List<WorkshopUsage> workshopUsages = findByCustomerIdAndExitTimeIsNull(customerId.getValue());
        if (workshopUsages.size() > 1) {
            throw new IllegalStateException("More than one running workshop usage of customer [id: " + customerId.getValue() + "]");
        }

        return workshopUsages.stream().findFirst();
    }

    List<WorkshopUsage> findByWorkshopSessionId(UUID workshopSessionId);

    default List<WorkshopUsage> findByWorkshopSessionId(WorkshopSessionId workshopSessionId) {
        return findByWorkshopSessionId(workshopSessionId.getValue());
    }

    boolean existsByWorkshopSessionIdAndExitTimeIsNull(UUID workshopSessionId);

    default boolean existsByWorkshopSessionIdAndExitTimeIsNull(WorkshopSessionId workshopSessionId) {
        return existsByWorkshopSessionIdAndExitTimeIsNull(workshopSessionId.getValue());
    }

    List<WorkshopUsage> findByExitTimeIsNull();

    @Query("""
            select count(distinct usage.customerId)
            from WorkshopUsage usage
            where usage.entryTime >= :entryTimeFromInclusive
              and usage.entryTime < :entryTimeUntilExclusive
            """)
    long countDistinctCustomerIdsByEntryTime(Instant entryTimeFromInclusive, Instant entryTimeUntilExclusive);

    @Query("""
            select count(distinct usage.customerId)
            from WorkshopUsage usage
            where usage.entryTime >= :entryTimeFromInclusive
              and usage.entryTime < :entryTimeUntilExclusive
              and not exists (
                  select running.id
                  from WorkshopUsage running
                  where running.customerId = usage.customerId
                    and running.exitTime is null
              )
            """)
    long countDistinctCheckedOutCustomerIdsByEntryTime(Instant entryTimeFromInclusive, Instant entryTimeUntilExclusive);

}

package de.schaffbar.core_pos.shared.event.outbox;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource;
import de.schaffbar.core_pos.integration.IntegrationTest;
import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.payload.WorkshopUsageEventPayload.WorkshopUsageEnteredPayload;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;
import de.schaffbar.core_pos.shared.id.WorkshopUsageId;

// what only the database shows: the column payload is JSONB (V13) and holds only the payload of the event – the rest
// of the envelope has columns of its own; the dates are ISO strings written by SchaffbarEvent's JsonMapper, not by the
// one Hibernate uses for JSON columns
@IntegrationTest
class OutboxEventStoreIntegrationTest {

    @Autowired
    private OutboxEventStore outboxEventStore;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void save_storesOnlyThePayloadAsJsonb() {
        // given
        WorkshopUsageEnteredPayload payload = givenWorkshopUsageEnteredPayload();
        SchaffbarEvent event = SchaffbarEvent.workshopUsageEvent(EventType.WORKSHOP_USAGE_ENTERED, payload.id(), payload);

        // when
        this.transactionTemplate.executeWithoutResult(status -> this.outboxEventStore.save(List.of(event)));

        // then
        Map<String, Object> row = readPayloadWithSql(event);
        assertThat(row.get("column_type")).isEqualTo("jsonb");
        assertThat(row.get("id")).isEqualTo(payload.id().getValue().toString());
        assertThat(row.get("customer_id")).isEqualTo(payload.customerId().getValue().toString());
        assertThat(row.get("entry_time")).isEqualTo(payload.entryTime().toString());
        assertThat(row.get("has_envelope_field")).isEqualTo(false);
    }

    @Test
    void save_eventIsReadBackUnchanged() {
        // given
        WorkshopUsageEnteredPayload payload = givenWorkshopUsageEnteredPayload();
        SchaffbarEvent event = SchaffbarEvent.workshopUsageEvent(EventType.WORKSHOP_USAGE_ENTERED, payload.id(), payload);

        // when
        this.transactionTemplate.executeWithoutResult(status -> this.outboxEventStore.save(List.of(event)));

        // then
        OutboxEvent outboxEvent = this.outboxEventRepository.findById(event.getId()).orElseThrow();
        assertThat(outboxEvent.getEventType()).isEqualTo(event.getType());
        assertThat(outboxEvent.getVersion()).isEqualTo(event.getVersion());
        assertThat(outboxEvent.getAggregateType()).isEqualTo(event.getAggregateType());
        assertThat(outboxEvent.getAggregateId()).isEqualTo(event.getAggregateId());
        assertThat(outboxEvent.getCreatedAt()).isCloseTo(event.getTimestamp(), within(1, ChronoUnit.MICROS));
        assertThat(outboxEvent.getPayload()).isEqualTo(event.getPayload());
    }

    // ------------------------------------------------------------------------
    // given

    private WorkshopUsageEnteredPayload givenWorkshopUsageEnteredPayload() {
        return new WorkshopUsageEnteredPayload(WorkshopUsageId.random(), CustomerId.random(), WorkshopSessionId.random(), Instant.now(),
                WorkshopUsageSource.GATE);
    }

    // ------------------------------------------------------------------------
    // helper

    // jsonb_exists_any instead of the operator ?| – JDBC would take the ? for a parameter
    private Map<String, Object> readPayloadWithSql(SchaffbarEvent event) {
        return this.jdbcTemplate.queryForMap("""
                SELECT pg_typeof(payload)::text AS column_type,
                       payload->>'id' AS id,
                       payload->>'customerId' AS customer_id,
                       payload->>'entryTime' AS entry_time,
                       jsonb_exists_any(payload, ARRAY['type', 'timestamp', 'aggregateId', 'payload']) AS has_envelope_field
                FROM schaffbar.outbox_event
                WHERE id = ?
                """, event.getId());
    }

}

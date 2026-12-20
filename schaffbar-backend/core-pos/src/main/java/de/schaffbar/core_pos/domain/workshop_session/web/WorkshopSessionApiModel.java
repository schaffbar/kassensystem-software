package de.schaffbar.core_pos.domain.workshop_session.web;

import java.time.Instant;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

import de.schaffbar.core_pos.domain.tool_usage.ToolUsageViews.ToolUsageView;
import de.schaffbar.core_pos.domain.workshop_session.WorkshopSessionStatus;
import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource;
import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageViews.WorkshopUsageView;
import de.schaffbar.core_pos.read_facade.OpenWorkshopSessionViews.OpenWorkshopSessionView;
import de.schaffbar.core_pos.read_facade.OpenWorkshopSessionViews.ToolUsageSummaryView;
import de.schaffbar.core_pos.shared.id.ValueObjectMapper;

@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface WorkshopSessionApiModel extends ValueObjectMapper {

    WorkshopSessionApiModel MAPPER = Mappers.getMapper(WorkshopSessionApiModel.class);

    // ------------------------------------------------------------------------
    // mapping view to response

    @Mapping(target = "id", source = "session.id.value")
    @Mapping(target = "customerId", source = "session.customerId.value")
    @Mapping(target = "startTime", source = "session.startTime")
    @Mapping(target = "closeTime", source = "session.closeTime")
    @Mapping(target = "status", source = "session.status")
    @Mapping(target = "totalWorkshopDurationInMinutes", source = "workshopTotal.minutes")
    @Mapping(target = "totalWorkshopUnits", source = "workshopTotal.units")
    WorkshopSessionApiDto toWorkshopSessionApiDto(OpenWorkshopSessionView openWorkshopSession);

    @Mapping(target = "id", source = "id.value")
    @Mapping(target = "durationInMinutes", source = "billableDuration.minutes")
    @Mapping(target = "unitsUsed", source = "billableDuration.units")
    WorkshopUsageApiDto toWorkshopUsageApiDto(WorkshopUsageView workshopUsage);

    @Mapping(target = "toolId", source = "toolId.value")
    @Mapping(target = "totalDurationInMinutes", source = "total.minutes")
    @Mapping(target = "totalUnits", source = "total.units")
    ToolUsageSummaryApiDto toToolUsageSummaryApiDto(ToolUsageSummaryView toolUsageSummary);

    @Mapping(target = "id", source = "id.value")
    @Mapping(target = "durationInMinutes", source = "billableDuration.minutes")
    @Mapping(target = "unitsUsed", source = "billableDuration.units")
    ToolUsageDetailApiDto toToolUsageDetailApiDto(ToolUsageView toolUsage);

    // ------------------------------------------------------------------------
    // response

    record WorkshopSessionApiDto( //
            @NotBlank String id, //
            @NotBlank String customerId, //
            @NotNull Instant startTime, //
            Instant closeTime, //
            @NotNull WorkshopSessionStatus status, //
            @PositiveOrZero long totalWorkshopDurationInMinutes, //
            @PositiveOrZero long totalWorkshopUnits, //
            @NotNull List<@Valid @NotNull WorkshopUsageApiDto> workshopUsages, //
            @NotNull List<@Valid @NotNull ToolUsageSummaryApiDto> toolUsageSummaries //
    ) {}

    record WorkshopUsageApiDto( //
            @NotBlank String id, //
            @NotNull Instant entryTime, //
            Instant exitTime, //
            @NotNull WorkshopUsageSource entrySource, //
            WorkshopUsageSource exitSource, //
            @PositiveOrZero Long durationInMinutes, //
            @PositiveOrZero Long unitsUsed //
    ) {}

    record ToolUsageSummaryApiDto( //
            @NotBlank String toolId, //
            String toolName, //
            boolean running, //
            @PositiveOrZero long totalDurationInMinutes, //
            @PositiveOrZero long totalUnits, //
            @NotNull List<@Valid @NotNull ToolUsageDetailApiDto> usages //
    ) {}

    record ToolUsageDetailApiDto( //
            @NotBlank String id, //
            @NotNull Instant startTime, //
            Instant endTime, //
            @PositiveOrZero Long durationInMinutes, //
            @PositiveOrZero Long unitsUsed //
    ) {}

}

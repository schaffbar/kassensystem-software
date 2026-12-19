package de.schaffbar.core_pos.domain.tool_certification.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationCommands.CreateToolCertificationsCommand;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationStatus;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationViews.ToolCertificationView;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.id.ValueObjectMapper;
import de.schaffbar.core_pos.shared.validation.CertificationDate;

@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface ToolCertificationApiModel extends ValueObjectMapper {

    ToolCertificationApiModel MAPPER = Mappers.getMapper(ToolCertificationApiModel.class);

    // ------------------------------------------------------------------------
    // mapping view to response

    @Mapping(target = "id", source = "id.value")
    @Mapping(target = "customerId", source = "customerId.value")
    @Mapping(target = "toolId", source = "toolId.value")
    @Mapping(target = "certifiedBy", source = "certifiedBy.value")
    ToolCertificationApiDto toToolCertificationApiDto(ToolCertificationView view);

    // ------------------------------------------------------------------------
    // mapping request body to command

    CreateToolCertificationsCommand toCreateToolCertificationsCommand(BatchCertifyRequestBody requestBody);

    // ------------------------------------------------------------------------
    // response

    record ToolCertificationApiDto( //
            @NotBlank String id, //
            @NotBlank String customerId, //
            @NotBlank String toolId, //
            @NotNull ToolCertificationStatus status, //
            @NotNull Instant certifiedAt, //
            @NotBlank String certifiedBy //
    ) {}

    // ------------------------------------------------------------------------
    // request body

    record BatchCertifyRequestBody( //
            @NotEmpty List<@NotNull @Valid CustomerId> customerIds, //
            @NotNull @Valid ToolId toolId, //
            @NotNull @Valid CustomerId certifiedBy, //
            @NotNull @CertificationDate LocalDate certifiedOn //
    ) {}

}

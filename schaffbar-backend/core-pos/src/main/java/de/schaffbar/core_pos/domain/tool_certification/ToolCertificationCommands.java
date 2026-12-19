package de.schaffbar.core_pos.domain.tool_certification;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.validation.CertificationDate;

public interface ToolCertificationCommands {

    // the batch of the portal – all customers on one day by one instructor (TC-4, TC-6); one
    // CreateToolCertificationCommand per customer
    @Builder
    @Validated
    record CreateToolCertificationsCommand( //
            @NotEmpty List<@NotNull @Valid CustomerId> customerIds, //
            @NotNull @Valid ToolId toolId, //
            @NotNull @Valid CustomerId certifiedBy, //
            @NotNull @CertificationDate LocalDate certifiedOn //
    ) {}

    @Builder
    @Validated
    record CreateToolCertificationCommand( //
            @Valid @NotNull CustomerId customerId, //
            @Valid @NotNull ToolId toolId, //
            @Valid @NotNull CustomerId certifiedBy, //
            @NotNull @CertificationDate LocalDate certifiedOn //
    ) {}

}

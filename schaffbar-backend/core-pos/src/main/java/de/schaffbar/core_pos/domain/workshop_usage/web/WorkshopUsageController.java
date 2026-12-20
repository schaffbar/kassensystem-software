package de.schaffbar.core_pos.domain.workshop_usage.web;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.use_case.WorkshopUsageStart;
import de.schaffbar.core_pos.use_case.WorkshopUsageStop;

// only changes – nothing to read, so no read facade (skill backend-use-case, "Read facade")
@Validated
@RestController
@RequiredArgsConstructor
@RequestMapping(path = "/api/v1/workshop-usages")
public class WorkshopUsageController {

    private final @NonNull WorkshopUsageStart workshopUsageStart;

    private final @NonNull WorkshopUsageStop workshopUsageStop;

    // ------------------------------------------------------------------------
    // command

    // WU-8, WU-10 – staff check the person in in the portal (PORTAL), at the current time
    @PutMapping(value = "/{customerId}/check-in")
    public ResponseEntity<Void> checkIn(@PathVariable @NotNull @Valid CustomerId customerId) {
        this.workshopUsageStart.process(customerId, WorkshopUsageSource.PORTAL);

        return ResponseEntity.noContent().build();
    }

    // WU-8, WU-10 – staff check the person out in the portal (PORTAL), at the current time
    @PutMapping(value = "/{customerId}/check-out")
    public ResponseEntity<Void> checkOut(@PathVariable @NotNull @Valid CustomerId customerId) {
        this.workshopUsageStop.process(customerId, WorkshopUsageSource.PORTAL);

        return ResponseEntity.noContent().build();
    }

}

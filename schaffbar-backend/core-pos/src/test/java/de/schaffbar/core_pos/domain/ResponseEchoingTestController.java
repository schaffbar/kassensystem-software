package de.schaffbar.core_pos.domain;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// lives in domain/ because ApiResponseValidationAdvice only advises the controllers there (see
// ApiResponseValidationAdviceTest); answers with the body it gets – not validated on the way in, so a test can send a
// body that breaks the contract and see what the advice does with the response; @TestComponent keeps it out of the
// application context of the integration tests
@TestComponent
@RestController
@RequestMapping("/test/echo")
public class ResponseEchoingTestController {

    @PostMapping(value = "/single", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<TestApiDto> single(@RequestBody TestApiDto body) {
        return ResponseEntity.ok(body);
    }

    @PostMapping(value = "/list", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<List<TestApiDto>> list(@RequestBody List<TestApiDto> body) {
        return ResponseEntity.ok(body);
    }

    // like getOpenWorkshopSession without an open session
    @GetMapping(value = "/empty", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<TestApiDto> empty() {
        return ResponseEntity.ok(null);
    }

    // ------------------------------------------------------------------------
    // helper

    public record TestApiDto( //
            @NotBlank String id, //
            @PositiveOrZero Long count, //
            @NotNull @Valid TestPartApiDto part, //
            @NotNull List<@Valid @NotNull TestPartApiDto> parts //
    ) {}

    public record TestPartApiDto( //
            @NotBlank String name //
    ) {}

}

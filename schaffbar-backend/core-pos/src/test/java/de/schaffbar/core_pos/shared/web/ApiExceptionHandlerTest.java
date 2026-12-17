package de.schaffbar.core_pos.shared.web;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.ServletException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import de.schaffbar.core_pos.domain.ExceptionThrowingTestController;
import de.schaffbar.core_pos.domain.ExceptionThrowingTestController.TestRuleViolationException;
import de.schaffbar.core_pos.shared.id.RfidReaderId;
import de.schaffbar.core_pos.support.Json;

class ApiExceptionHandlerTest {

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        this.mvc = MockMvcTester.create(MockMvcBuilders //
                .standaloneSetup(new ExceptionThrowingTestController(), new OutsideDomainController()) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler()) //
                .build());
    }

    @Test
    void resourceNotFound_is404WithCodeAndResource() {
        // given
        RfidReaderId rfidReaderId = RfidReaderId.random();

        // when
        MvcTestResult result = notFound(rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        // the literal on purpose: the portal translates exactly this code (shared.errors.RESOURCE_NOT_FOUND)
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("RESOURCE_NOT_FOUND");
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo("RFID_READER");
        assertThat(result).bodyJson().extractingPath("$.detail").asString().contains(rfidReaderId.getValue().toString());
    }

    @Test
    void businessRuleViolation_is409WithCodeOfTheException() {
        // when
        MvcTestResult result = ruleViolation();

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(TestRuleViolationException.CODE);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Test rule violated");
    }

    @Test
    void constraintViolation_is400WithoutCode() {
        // when
        MvcTestResult result = constraintViolation();

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().doesNotHavePath("$.code");
    }

    @Test
    void illegalArgument_is400() {
        // when
        MvcTestResult result = illegalArgument();

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Invalid MAC address");
    }

    @Test
    void invalidRequestBody_is400ProblemDetail() {
        // when
        MvcTestResult result = body("{\"name\":\"\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
    }

    @Test
    void unexpectedException_is500WithoutDetailsOfTheException() {
        // when
        MvcTestResult result = unexpected();

        // then
        assertThat(result).hasStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Unexpected error");
    }

    @Test
    void controllerOutsideDomain_isNotAdvised() {
        // when
        MvcTestResult result = outside();

        // then
        assertThat(result).failure() //
                .isInstanceOf(ServletException.class) //
                .hasCauseInstanceOf(TestRuleViolationException.class);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult notFound(RfidReaderId rfidReaderId) {
        return this.mvc.get().uri("/test/not-found/{rfidReaderId}", rfidReaderId.getValue()).exchange();
    }

    private MvcTestResult ruleViolation() {
        return this.mvc.get().uri("/test/rule-violation").exchange();
    }

    private MvcTestResult constraintViolation() {
        return this.mvc.get().uri("/test/constraint-violation").exchange();
    }

    private MvcTestResult illegalArgument() {
        return this.mvc.get().uri("/test/illegal-argument").exchange();
    }

    private MvcTestResult body(String body) {
        return this.mvc.post().uri("/test/body") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult unexpected() {
        return this.mvc.get().uri("/test/unexpected").exchange();
    }

    private MvcTestResult outside() {
        return this.mvc.get().uri("/outside").exchange();
    }

    // ------------------------------------------------------------------------
    // helper

    // like device/: answers in its own format, the advice must not touch it
    @RestController
    static class OutsideDomainController {

        @GetMapping("/outside")
        void outside() {
            throw new TestRuleViolationException();
        }

    }

}

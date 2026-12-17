package de.schaffbar.core_pos.shared.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import de.schaffbar.core_pos.domain.ResponseEchoingTestController;
import de.schaffbar.core_pos.domain.ResponseEchoingTestController.TestApiDto;
import de.schaffbar.core_pos.domain.ResponseEchoingTestController.TestPartApiDto;
import de.schaffbar.core_pos.support.Json;

class ApiResponseValidationAdviceTest {

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        this.mvc = MockMvcTester.create(MockMvcBuilders //
                .standaloneSetup(new ResponseEchoingTestController(), new OutsideDomainController()) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    @Test
    void validBody_isSent() {
        // given
        TestApiDto body = validBody();

        // when
        MvcTestResult result = single(body);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(body.id());
        assertThat(result).bodyJson().extractingPath("$.part.name").isEqualTo(body.part().name());
    }

    @Test
    void invalidField_is500WithoutDetails() {
        // given
        TestApiDto body = new TestApiDto("", 1L, validPart(), List.of(validPart()));

        // when
        MvcTestResult result = single(body);

        // then
        expectUnexpectedError(result);
    }

    @Test
    void invalidElementOfAList_is500WithoutDetails() {
        // given
        TestApiDto broken = new TestApiDto(UUID.randomUUID().toString(), -1L, validPart(), List.of(validPart()));

        // when
        MvcTestResult result = list(List.of(validBody(), broken, validBody()));

        // then
        expectUnexpectedError(result);
    }

    @Test
    void nullElementOfAList_is500WithoutDetails() {
        // given
        String body = "[" + Json.write(validBody()) + ",null]";

        // when
        MvcTestResult result = list(body);

        // then
        expectUnexpectedError(result);
        assertThat(result.getMvcResult().getResolvedException()).hasMessageContaining("[1] must not be null");
    }

    @Test
    void invalidNestedPart_is500WithoutDetails() {
        // given
        TestApiDto body = new TestApiDto(UUID.randomUUID().toString(), 1L, new TestPartApiDto(" "), List.of(validPart()));

        // when
        MvcTestResult result = single(body);

        // then
        expectUnexpectedError(result);
    }

    @Test
    void invalidElementOfANestedList_is500WithoutDetails() {
        // given
        TestApiDto body = new TestApiDto(UUID.randomUUID().toString(), 1L, validPart(), List.of(validPart(), new TestPartApiDto("")));

        // when
        MvcTestResult result = single(body);

        // then
        expectUnexpectedError(result);
    }

    @Test
    void emptyBody_isSent() {
        // when
        MvcTestResult result = empty();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).hasBodyTextEqualTo("");
    }

    @Test
    void controllerOutsideTheApi_isNotValidated() {
        // given
        TestApiDto body = new TestApiDto("", -1L, validPart(), List.of(validPart()));

        // when
        MvcTestResult result = outside(body);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo("");
    }

    @Test
    void violation_isReportedWithEndpointFieldAndValue() {
        // given
        TestApiDto broken = new TestApiDto(UUID.randomUUID().toString(), -7L, new TestPartApiDto(""), List.of(validPart()));

        // when
        MvcTestResult result = list(List.of(validBody(), broken));

        // then – the exception ApiExceptionHandler logs with its stack trace; the constraint messages are left out, they
        // depend on the locale of the JVM
        assertThat(result.getMvcResult().getResolvedException()) //
                .isInstanceOf(IllegalStateException.class) //
                .hasMessageContaining("POST /test/echo/list") //
                .hasMessageContaining("[1].count ") //
                .hasMessageContaining("(value: -7)") //
                .hasMessageContaining("[1].part.name ") //
                .hasMessageContaining("(value: '')") //
                .hasMessageNotContaining("[0]");
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult single(TestApiDto body) {
        return post("/test/echo/single", Json.write(body));
    }

    private MvcTestResult list(List<TestApiDto> body) {
        return list(Json.write(body));
    }

    private MvcTestResult list(String body) {
        return post("/test/echo/list", body);
    }

    private MvcTestResult empty() {
        return this.mvc.get().uri("/test/echo/empty").exchange();
    }

    private MvcTestResult outside(TestApiDto body) {
        return post("/outside", Json.write(body));
    }

    private MvcTestResult post(String path, String body) {
        return this.mvc.post().uri(path) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    // ------------------------------------------------------------------------
    // then

    // a broken response is a bug: the same 500 as every other one, the details stay in the log
    private void expectUnexpectedError(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(result).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(result).bodyJson().extractingPath("$.detail").isEqualTo("Unexpected error");
        assertThat(result).bodyJson().doesNotHavePath("$.code");
        assertThat(result.getMvcResult().getResolvedException()).isInstanceOf(IllegalStateException.class);
    }

    // ------------------------------------------------------------------------
    // helper

    private static TestApiDto validBody() {
        return new TestApiDto(UUID.randomUUID().toString(), 1L, validPart(), List.of(validPart()));
    }

    private static TestPartApiDto validPart() {
        return new TestPartApiDto(UUID.randomUUID().toString());
    }

    // like device/: answers in its own format, the advice must not touch it
    @RestController
    static class OutsideDomainController {

        @PostMapping(value = "/outside", produces = MediaType.APPLICATION_JSON_VALUE)
        ResponseEntity<TestApiDto> outside(@RequestBody TestApiDto body) {
            return ResponseEntity.ok(body);
        }

    }

}

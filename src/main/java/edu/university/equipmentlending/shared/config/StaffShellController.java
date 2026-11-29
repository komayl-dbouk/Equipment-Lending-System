package edu.university.equipmentlending.shared.config;

import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;

/** Allowlisted SPA shell routes; API and unknown routes never fall through here. */
@Controller
final class StaffShellController implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/assets/**").addResourceLocations("classpath:/static/assets/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
    }

    @RequestMapping(path = {"/", "/overview", "/signin", "/equipment", "/students", "/loans"},
            method = {RequestMethod.GET, RequestMethod.HEAD})
    String shell() { return "forward:/index.html"; }
}

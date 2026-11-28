package edu.university.equipmentlending.shared.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.http.HttpMethod;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties({StaffAccessProperties.class, BrowserRequestProtectionProperties.class})
public class SecurityConfiguration {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            StaffAuthenticationEntryPoint authenticationEntryPoint,
            BrowserRequestProtectionProperties browserProperties, ObjectMapper objectMapper,
            Clock clock) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers("/actuator/health").permitAll()
                        .requestMatchers(HttpMethod.GET, "/", "/overview", "/signin", "/equipment", "/students", "/loans", "/index.html", "/assets/**", "/favicon.ico").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/", "/overview", "/signin", "/equipment", "/students", "/loans", "/index.html", "/assets/**", "/favicon.ico").permitAll()
                        .requestMatchers("/api/**").hasRole("STAFF")
                        .anyRequest().denyAll())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(authenticationEntryPoint))
                .httpBasic(basic -> basic.authenticationEntryPoint(authenticationEntryPoint))
                .addFilterBefore(new BrowserRequestProtectionFilter(browserProperties, objectMapper, clock),
                        BasicAuthenticationFilter.class)
                .build();
    }

    @Bean
    UserDetailsService staffUserDetailsService(StaffAccessProperties properties,
            PasswordEncoder passwordEncoder) {
        UserDetails staff = User.withUsername(properties.username())
                .password(passwordEncoder.encode(properties.password()))
                .roles("STAFF")
                .build();
        return new InMemoryUserDetailsManager(staff);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}

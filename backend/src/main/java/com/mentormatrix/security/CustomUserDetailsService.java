package com.mentormatrix.security;

import com.mentormatrix.entity.Admin;
import com.mentormatrix.entity.Student;
import com.mentormatrix.entity.User;
import com.mentormatrix.enums.Role;
import com.mentormatrix.repository.AdminRepository;
import com.mentormatrix.repository.StudentRepository;
import com.mentormatrix.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final AdminRepository adminRepository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;

    public CustomUserDetailsService(AdminRepository adminRepository, StudentRepository studentRepository, UserRepository userRepository) {
        this.adminRepository = adminRepository;
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        Optional<Admin> admin = adminRepository.findByEmailAndDeletedFalse(cleanEmail);
        if (admin.isPresent()) {
            return CustomUserDetails.fromAdmin(admin.get());
        }

        Optional<Student> student = studentRepository.findByEmailAndDeletedFalse(cleanEmail);
        if (student.isPresent()) {
            return CustomUserDetails.fromStudent(student.get());
        }

        Optional<User> user = userRepository.findByEmailAndDeletedFalse(cleanEmail);
        if (user.isPresent()) {
            Role role = user.get().getRole() != null && "ADMIN".equalsIgnoreCase(user.get().getRole().name())
                    ? Role.ADMIN
                    : Role.STUDENT;
            return CustomUserDetails.fromUser(user.get(), role);
        }

        throw new UsernameNotFoundException("User not found with email: " + email);
    }

    public UserDetails loadUserByEmailAndRole(String email, String role) throws UsernameNotFoundException {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        if ("ADMIN".equalsIgnoreCase(role)) {
            Optional<Admin> admin = adminRepository.findByEmailAndDeletedFalse(cleanEmail);
            if (admin.isPresent()) {
                return CustomUserDetails.fromAdmin(admin.get());
            }
            return userRepository.findByEmailAndDeletedFalse(cleanEmail)
                    .map(u -> CustomUserDetails.fromUser(u, Role.ADMIN))
                    .orElseThrow(() -> new UsernameNotFoundException("Admin not found with email: " + email));
        } else if ("STUDENT".equalsIgnoreCase(role)) {
            Optional<Student> student = studentRepository.findByEmailAndDeletedFalse(cleanEmail);
            if (student.isPresent()) {
                return CustomUserDetails.fromStudent(student.get());
            }
            return userRepository.findByEmailAndDeletedFalse(cleanEmail)
                    .map(u -> CustomUserDetails.fromUser(u, Role.STUDENT))
                    .orElseThrow(() -> new UsernameNotFoundException("Student not found with email: " + email));
        } else {
            throw new UsernameNotFoundException("Invalid role provided: " + role);
        }
    }
}
